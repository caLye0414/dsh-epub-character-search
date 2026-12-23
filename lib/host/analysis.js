/**
 * The only path that calls a model. It is invoked explicitly by the page's
 * "AI 分析" action beside a first appearance, reads the selected book's
 * chapter text to choose original-text evidence, asks the configured default
 * model for a strict JSON profile, verifies every quoted excerpt against the
 * full book, and saves only evidence-backed fields to that book's folder.
 */
import {
  profileMatchesQuery, profileSearchKeys,
} from './library.js'
import {
  AppError, buildNormalized, clamp, cleanString, isNonEmptyString, normalizeText, sha256,
} from './util.js'

const PRONOUN_ALIASES = new Set([
  '他', '她', '它', '我', '你', '您', '我们', '你们', '他们', '她们', '它们', '咱们',
  '大家', '众人', '自己', '对方', '此人', '这人', '那人', '该人',
].map((value) => normalizeText(value)))

const TOPIC_FIELDS = [
  { key: 'identity', zh: '身份', alt: ['identity', '身份'] },
  { key: 'appearance', zh: '外貌', alt: ['appearance', 'looks', '外貌'] },
  { key: 'clothing', zh: '衣着', alt: ['clothing', 'attire', 'dress', '衣着'] },
  { key: 'personality', zh: '性格', alt: ['personality', 'character', '性格'] },
]

const SYSTEM_PROMPT = [
  '你是一名严谨的文学文本分析助手。你只能依据用户提供的这部书的原文证据，不得使用书外知识，不得猜测、补全或编造。',
  '请围绕用户指定的人物整理以下七类信息：姓名、别名、身份、外貌、衣着、性格、关系。',
  '只输出一个合法的 JSON 对象，不要输出 Markdown 代码块、注释或任何额外说明。JSON 结构必须严格如下：',
  '{',
  '  "name": "人物在书中最完整的姓名或正名（字符串）",',
  '  "aliases": ["原文中明确出现的简称、昵称、别名、尊称等称谓"],',
  '  "identity": {"summary": "身份信息", "evidence": ["原文逐字摘录"]},',
  '  "appearance": {"summary": "外貌信息", "evidence": ["原文逐字摘录"]},',
  '  "clothing": {"summary": "衣着信息", "evidence": ["原文逐字摘录"]},',
  '  "personality": {"summary": "性格信息", "evidence": ["原文逐字摘录"]},',
  '  "relationships": [{"target": "关系对象姓名或称谓", "relation": "与对方的关系", "evidence": ["原文逐字摘录"]}]',
  '}',
  '硬性要求：',
  '1. evidence 中的每一条都必须是上面提供的原文中真实出现、逐字连续的短句（建议 6–80 字），不要改写、不要拼接不相邻的句子；确需省略中间内容时，用“……”分隔两段各自连续的原文。',
  '2. 某一类在提供的原文中没有明确依据时，该类 summary 必须为空字符串 ""，evidence 必须为 []；不要根据常识、书名或人物名气补全。',
  '3. aliases 只收录原文中确实出现过的、能指代这个人物的称呼；不要把“他、她、我”等代词或泛称列进去，也不要重复 name。',
  '4. relationships 只写有原文依据的关系；target 和 relation 要具体、简短（如“父子”“师徒”“夫妻”），每条都要有 evidence。',
  '5. 所有 summary 用简洁的中文陈述；只描述文本明确支持的事实，不评价、不推测。',
  '6. 若原文中同名可能指多个人物，只整理与用户所给称呼及首次出场语境一致的主要人物，并在 identity.summary 中如实说明可能存在的同名歧义。',
].join('\n')

function normalizedTermsFor(query, existingProfile) {
  const values = [query]
  if (existingProfile) values.push(...profileSearchKeys(existingProfile))
  const terms = []
  const seen = new Set()
  for (const value of values) {
    const normalized = normalizeText(value)
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized)
      terms.push(normalized)
    }
  }
  return terms
}

/** Occurrences of normalized terms across full chapter text, for evidence windows. */
function collectOccurrences(chapters, terms) {
  const found = []
  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex += 1) {
    const chapter = chapters[chapterIndex]
    const normalized = buildNormalized(chapter.text)
    for (const term of terms) {
      if (!term) continue
      let from = 0
      while (from <= normalized.text.length - term.length) {
        const pos = normalized.text.indexOf(term, from)
        if (pos < 0) break
        const start = normalized.starts[pos]
        const end = normalized.ends[pos + term.length - 1]
        if (Number.isInteger(start) && Number.isInteger(end) && end > start) {
          found.push({ chapterIndex, start, end, term })
        }
        from = pos + Math.max(1, term.length)
      }
    }
  }
  found.sort((a, b) => a.chapterIndex - b.chapterIndex || a.start - b.start || b.term.length - a.term.length)
  const deduped = []
  let lastChapter = -1
  let lastEnd = -1
  for (const occurrence of found) {
    if (occurrence.chapterIndex === lastChapter && occurrence.start < lastEnd) continue
    deduped.push(occurrence)
    lastChapter = occurrence.chapterIndex
    lastEnd = occurrence.end
  }
  return deduped
}

function adjustWindowStart(text, start) {
  if (start > 0 && start < text.length) {
    const code = text.charCodeAt(start)
    if (code >= 0xdc00 && code <= 0xdfff) return start - 1
  }
  return start
}

function adjustWindowEnd(text, end) {
  if (end > 0 && end < text.length) {
    const code = text.charCodeAt(end)
    if (code >= 0xdc00 && code <= 0xdfff) return end + 1
  }
  return end
}

function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start)
  const merged = []
  for (const range of sorted) {
    const last = merged[merged.length - 1]
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end)
    else merged.push({ start: range.start, end: range.end })
  }
  return merged
}

function rangesOf(windows) {
  const byChapter = new Map()
  for (const window of windows) {
    if (!byChapter.has(window.chapterIndex)) byChapter.set(window.chapterIndex, [])
    byChapter.get(window.chapterIndex).push({ start: window.start, end: window.end })
  }
  const result = new Map()
  let total = 0
  for (const [chapterIndex, ranges] of [...byChapter.entries()].sort((a, b) => a[0] - b[0])) {
    const merged = mergeRanges(ranges)
    result.set(chapterIndex, merged)
    for (const range of merged) total += range.end - range.start
  }
  return { ranges: result, total }
}

function windowFor(chapters, occurrence, radius) {
  const text = chapters[occurrence.chapterIndex].text
  return {
    chapterIndex: occurrence.chapterIndex,
    start: adjustWindowStart(text, Math.max(0, occurrence.start - radius)),
    end: adjustWindowEnd(text, Math.min(text.length, occurrence.end + radius)),
  }
}

/**
 * Select either the whole book or occurrence-centred excerpts under a
 * character budget. The first appearance gets a wider window; remaining
 * windows are spread evenly across the rest of the book.
 */
function selectEvidence(chapters, occurrences, budget) {
  const totalChars = chapters.reduce((total, chapter) => total + chapter.text.length, 0)
  if (totalChars <= budget) {
    const ranges = new Map()
    for (let i = 0; i < chapters.length; i += 1) ranges.set(i, [{ start: 0, end: chapters[i].text.length }])
    return { mode: 'full', ranges, totalChars, evidenceChars: totalChars, excerptCount: chapters.length }
  }
  const first = windowFor(chapters, occurrences[0], 700)
  const firstLength = first.end - first.start
  const remainingBudget = Math.max(0, budget - firstLength)
  const others = occurrences.slice(1).map((occurrence) => windowFor(chapters, occurrence, 420))
  const averageMatch = occurrences.reduce((total, item) => total + (item.end - item.start), 0) / occurrences.length
  const unit = 840 + Math.max(2, averageMatch)
  const capacity = Math.min(others.length, Math.floor(remainingBudget / unit))

  let selectedOthers = []
  if (capacity >= others.length) {
    selectedOthers = others
  } else if (capacity > 0) {
    const picked = new Set()
    for (let j = 0; j < capacity; j += 1) {
      const index = capacity === 1
        ? Math.floor((others.length - 1) / 2)
        : Math.round((j * (others.length - 1)) / (capacity - 1))
      picked.add(index)
    }
    selectedOthers = [...picked].sort((a, b) => a - b).map((index) => others[index])
  }

  let chosen = [first, ...selectedOthers]
  let built = rangesOf(chosen)
  // Guard against a long query term making sampled windows slightly exceed the budget.
  while (built.total > budget && selectedOthers.length > 0) {
    selectedOthers = selectedOthers.slice(0, -1)
    chosen = [first, ...selectedOthers]
    built = rangesOf(chosen)
  }
  let excerptCount = 0
  for (const ranges of built.ranges.values()) excerptCount += ranges.length
  return {
    mode: 'excerpts', ranges: built.ranges, totalChars,
    evidenceChars: built.total, excerptCount,
  }
}

function buildEvidenceText(chapters, selection) {
  const parts = []
  for (const [chapterIndex, ranges] of [...selection.ranges.entries()].sort((a, b) => a[0] - b[0])) {
    const chapter = chapters[chapterIndex]
    const title = chapter.title ? ` ${chapter.title}` : ''
    for (const range of ranges) {
      const label = selection.mode === 'full'
        ? `〔第${chapterIndex + 1}章${title}｜全文〕`
        : `〔第${chapterIndex + 1}章${title}｜原文第${range.start + 1}–${range.end}字〕`
      parts.push(`${label}\n${chapter.text.slice(range.start, range.end)}`)
    }
  }
  return parts.join('\n\n')
}

function buildUserPrompt({ book, query, existingProfile, selection, evidenceText }) {
  const authors = Array.isArray(book.authors) && book.authors.length > 0 ? book.authors.join('、') : '未注明'
  const scope = selection.mode === 'full'
    ? `全书正文（共 ${selection.totalChars} 字，全部提供）`
    : `原文节选（${selection.excerptCount} 段，共 ${selection.evidenceChars} 字；全书 ${selection.totalChars} 字，按人物出现位置从全书中抽取）`
  const known = existingProfile
    ? [
      `已有档案正名：${existingProfile.name}`,
      `已有别名：${(existingProfile.aliases ?? []).join('、') || '无'}`,
      '请沿用已有正名，并把原文中新发现的称谓补充到 aliases。',
    ].join('\n')
    : '尚无该人物的已保存档案。'
  return [
    `书名：《${book.title}》`,
    `作者：${authors}`,
    `用户输入的待分析人物称呼：${query}`,
    known,
    `本次提供的原文证据范围：${scope}`,
    selection.mode === 'full'
      ? '下面提供全书正文。只依据这些原文整理。'
      : '下面只提供全书正文中与人物出现位置相关的原文节选。若某方面在节选中没有明确出现，请留空，不要推测节选之外的原文。',
    '',
    '【原文开始】',
    evidenceText,
    '【原文结束】',
    '',
    '请严格按系统消息规定的 JSON 结构输出该人物的档案。',
  ].join('\n')
}

function stripOuterQuotes(value) {
  let text = String(value ?? '').trim()
  const pairs = [['“', '”'], ['"', '"'], ['‘', '’'], ["'", "'"], ['「', '」'], ['『', '』'], ['《', '》']]
  let changed = true
  while (changed && text.length >= 2) {
    changed = false
    for (const [open, close] of pairs) {
      if (text.startsWith(open) && text.endsWith(close)) {
        text = text.slice(open.length, text.length - close.length).trim()
        changed = true
      }
    }
  }
  return text
}

/**
 * Verify a model-cited excerpt against the whole book. Ellipses split the
 * citation into independently continuous pieces; every piece must occur.
 */
function makeEvidenceVerifier(bookNormalized) {
  return (rawQuote) => {
    if (typeof rawQuote !== 'string') return null
    const quote = stripOuterQuotes(cleanString(rawQuote, 360))
    if (!quote) return null
    const segments = quote.split(/(?:\.{3,}|…+|⋯+)/u).map((part) => normalizeText(part)).filter(Boolean)
    if (segments.length === 0) return null
    if (segments.some((segment) => segment.length < 2)) return null
    if (!segments.every((segment) => bookNormalized.includes(segment))) return null
    return quote.slice(0, 300)
  }
}

function sanitizeEvidenceList(raw, verify) {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
  const verified = []
  const seen = new Set()
  for (const item of list) {
    const quote = verify(item)
    if (!quote) continue
    const key = normalizeText(quote)
    if (!key || seen.has(key)) continue
    seen.add(key)
    verified.push(quote)
    if (verified.length >= 6) break
  }
  return verified
}

function pickKey(object, keys) {
  if (!object || typeof object !== 'object') return undefined
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(object, key) && object[key] !== undefined) return object[key]
  }
  return undefined
}

function sanitizeTopic(raw, verify) {
  if (raw === null || raw === undefined) return null
  const rawSummary = typeof raw === 'string' ? raw : pickKey(raw, ['summary', 'text', 'content', 'description'])
  const summary = cleanString(typeof rawSummary === 'string' ? rawSummary : '', 1500)
  if (!summary) return null
  const rawEvidence = typeof raw === 'object' && raw !== null
    ? pickKey(raw, ['evidence', 'quotes', 'quote', 'support', 'citations'])
    : undefined
  const evidence = sanitizeEvidenceList(rawEvidence, verify)
  if (evidence.length === 0) return null
  return { summary, evidence }
}

function sanitizeAliases(rawAliases, canonicalName, query, bookNormalized, existingProfile) {
  let list = []
  if (Array.isArray(rawAliases)) list = rawAliases
  else if (typeof rawAliases === 'string') list = rawAliases.split(/[、,，;；\n]/)
  const aliases = []
  const seen = new Set()
  const canonicalNorm = normalizeText(canonicalName)
  if (canonicalNorm) seen.add(canonicalNorm)
  const add = (raw) => {
    const alias = stripOuterQuotes(cleanString(typeof raw === 'string' ? raw : '', 80))
    if (!alias) return
    const normalized = normalizeText(alias)
    if (!normalized || normalized.length > 60 || seen.has(normalized) || PRONOUN_ALIASES.has(normalized)) return
    if (!bookNormalized.includes(normalized)) return
    seen.add(normalized)
    aliases.push(alias)
  }
  for (const item of list) {
    add(item)
    if (aliases.length >= 24) break
  }
  // The caller's query is also a name the reader used; keep it searchable when
  // it really appears in the book and differs from the canonical name.
  const queryNorm = normalizeText(query)
  if (queryNorm && queryNorm !== canonicalNorm && !seen.has(queryNorm)
    && !PRONOUN_ALIASES.has(queryNorm) && bookNormalized.includes(queryNorm) && aliases.length < 24) {
    aliases.unshift(cleanString(query, 80))
  }
  if (existingProfile && Array.isArray(existingProfile.aliases)) {
    for (const existingAlias of existingProfile.aliases) {
      if (aliases.length >= 24) break
      const alias = stripOuterQuotes(cleanString(existingAlias, 80))
      const normalized = normalizeText(alias)
      if (!alias || !normalized || seen.has(normalized) || PRONOUN_ALIASES.has(normalized)) continue
      seen.add(normalized)
      aliases.push(alias)
    }
  }
  return aliases
}

function sanitizeRelationships(raw, verify) {
  if (!Array.isArray(raw)) return []
  const results = []
  const seen = new Set()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const target = stripOuterQuotes(cleanString(pickKey(item, ['target', 'name', 'person', 'character']) ?? '', 80))
    const relation = cleanString(pickKey(item, ['relation', 'relationship', 'type', 'description']) ?? '', 200)
    if (!target || !relation) continue
    const evidence = sanitizeEvidenceList(pickKey(item, ['evidence', 'quotes', 'quote', 'support']), verify)
    if (evidence.length === 0) continue
    const key = `${normalizeText(target)}|${normalizeText(relation)}`
    if (seen.has(key)) continue
    seen.add(key)
    results.push({ target, relation, evidence })
    if (results.length >= 40) break
  }
  return results
}

function extractJsonObject(rawText) {
  let text = String(rawText ?? '').replace(/^\uFEFF/, '').trim()
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  if (fence) text = fence[1].trim()
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first >= 0 && last > first) text = text.slice(first, last + 1)
  try {
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    return parsed
  } catch {
    throw new AppError('AI_PARSE_FAILED', '模型返回的内容不是有效的人物档案 JSON，本次未保存。请重试。', 502)
  }
}

async function resolveModelSelection(llm, defaultModel) {
  let providers = []
  try {
    providers = typeof llm.listProviders === 'function' ? llm.listProviders() : []
  } catch {
    providers = []
  }
  if (!Array.isArray(providers)) providers = []
  let selection = null
  try {
    const current = defaultModel?.currentSelection?.()
    if (current && isNonEmptyString(current.provider) && isNonEmptyString(current.model)) {
      selection = { provider: current.provider, model: current.model }
      if (typeof current.reasoningEffort === 'string' && current.reasoningEffort) selection.reasoningEffort = current.reasoningEffort
    }
  } catch {
    // Fall through to the first registered model below.
  }
  if (!selection) {
    const provider = Array.isArray(providers) && providers.length > 0 ? providers[0] : null
    if (provider) {
      let models = []
      try {
        models = await llm.listModels(provider.id)
      } catch {
        models = []
      }
      const model = Array.isArray(models) && models.length > 0 ? models[0] : null
      if (model) selection = { provider: provider.id, model: model.id }
    }
  }
  if (!selection) {
    throw new AppError('AI_MODEL_NOT_CONFIGURED', '没有可用的默认模型。请先在 DSH 设置中选择默认模型并配置凭据，然后再点击“AI 分析”。', 409)
  }
  if (Array.isArray(providers) && providers.length > 0 && !providers.some((provider) => provider.id === selection.provider)) {
    throw new AppError('AI_MODEL_UNAVAILABLE', `默认模型 ${selection.provider}/${selection.model} 当前未启用，请在 DSH 设置中检查模型配置。`, 409)
  }
  return selection
}

function failureToAppError(failure) {
  const code = typeof failure?.code === 'string' ? failure.code : 'AI_FAILED'
  const rawMessage = typeof failure?.message === 'string' ? failure.message : '模型请求失败。'
  if (code === 'aborted') return new AppError('AI_ABORTED', 'AI 分析已取消。', 499)
  if (code === 'MISSING_CREDENTIAL' || code === 'INVALID_CREDENTIAL' || code === 'AUTH') {
    return new AppError('AI_FAILED', `模型凭据缺失或无效，请先在 DSH 设置中配置模型凭据。（${code}）`, 502, { providerCode: code })
  }
  return new AppError('AI_FAILED', `模型请求失败（${code}）：${rawMessage}`, 502, { providerCode: code })
}

/**
 * Run one explicit AI analysis and save the verified profile.
 * @param {{ library: import('./library.js').Library, llm?: any, defaultModel?: any,
 *           bookId: string, query: string, profileId?: string, signal?: AbortSignal }} input
 */
export async function analyzeCharacter({ library, llm, defaultModel, bookId, query: rawQuery, profileId, signal }) {
  const query = cleanString(typeof rawQuery === 'string' ? rawQuery : '', 200)
  if (!query) throw new AppError('QUERY_REQUIRED', '缺少要分析的人物称呼，无法分析。', 400)
  if (!llm || typeof llm.stream !== 'function') {
    throw new AppError('AI_UNAVAILABLE', '当前环境没有可用的模型服务，无法进行 AI 分析。', 503)
  }
  if (signal?.aborted) throw new AppError('AI_ABORTED', 'AI 分析已取消。', 499)

  const source = await library.readAllChapterTexts(bookId)
  const { profiles } = await library.listProfiles(bookId)
  const qNorm = normalizeText(query)
  let existingProfile = null
  if (typeof profileId === 'string' && profileId) {
    const requested = profiles.find((profile) => profile.id === profileId) ?? null
    // Only reuse a profile that actually answers for this name/alias.
    if (requested && profileMatchesQuery(requested, qNorm)) existingProfile = requested
  }
  if (!existingProfile) existingProfile = profiles.find((profile) => profileMatchesQuery(profile, qNorm)) ?? null

  const chapters = source.chapters
  const terms = normalizedTermsFor(query, existingProfile)
  const occurrences = collectOccurrences(chapters, terms)
  if (occurrences.length === 0) {
    throw new AppError('AI_NO_OCCURRENCES', '在这本书中没有找到该称呼的出现位置，无法基于原文分析。', 409)
  }

  const selection = await resolveModelSelection(llm, defaultModel)
  let modelInfo = null
  try {
    if (typeof llm.resolveModelInfo === 'function') modelInfo = await llm.resolveModelInfo(selection.provider, selection.model, signal)
  } catch {
    modelInfo = null
  }
  const contextWindow = Number(modelInfo?.context?.contextWindow ?? modelInfo?.contextWindow ?? 0) || 0
  const budget = contextWindow > 0 ? clamp(Math.floor(contextWindow * 0.58), 2000, 90000) : 36000
  const evidence = selectEvidence(chapters, occurrences, budget)
  const evidenceText = buildEvidenceText(chapters, evidence)
  const userPrompt = buildUserPrompt({ book: source.book, query, existingProfile, selection: evidence, evidenceText })

  let text = ''
  const blockTexts = []
  let sawDelta = false
  let finish = null
  try {
    const options = {
      provider: selection.provider,
      model: selection.model,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: userPrompt }] }],
      signal,
    }
    if (selection.reasoningEffort !== undefined) options.reasoningEffort = selection.reasoningEffort
    for await (const chunk of llm.stream(options)) {
      if (!chunk || typeof chunk !== 'object') continue
      if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        sawDelta = true
        text += chunk.text
        if (text.length > 4 * 1024 * 1024) throw new AppError('AI_RESPONSE_TOO_LONG', '模型返回内容过长，本次未保存档案。', 502)
      } else if (chunk.type === 'block-end' && chunk.block?.type === 'text') {
        blockTexts[chunk.index] = chunk.block.text
      } else if (chunk.type === 'finish') {
        finish = chunk
      }
    }
  } catch (error) {
    if (error instanceof AppError) throw error
    if (signal?.aborted || error?.name === 'AbortError') throw new AppError('AI_ABORTED', 'AI 分析已取消。', 499)
    if (error && typeof error.code === 'string' && ['MISSING_CREDENTIAL', 'INVALID_CREDENTIAL', 'AUTH', 'RATE_LIMIT', 'QUOTA', 'NO_ADAPTER'].includes(error.code)) {
      throw failureToAppError({ code: error.code, message: error.message })
    }
    throw new AppError('AI_FAILED', `模型请求失败：${error?.message ?? String(error)}`, 502)
  }
  if (!sawDelta && blockTexts.length > 0) text = blockTexts.filter((value) => typeof value === 'string').join('')
  if (finish?.reason?.kind === 'aborted') throw new AppError('AI_ABORTED', 'AI 分析已取消。', 499)
  if (finish?.reason?.kind === 'error') {
    throw failureToAppError(finish.reason.failure ?? { code: 'AI_FAILED' })
  }
  if (signal?.aborted) throw new AppError('AI_ABORTED', 'AI 分析已取消。', 499)
  if (!text.trim()) throw new AppError('AI_EMPTY', '模型没有返回可用的档案内容，本次未保存。请重试。', 502)

  const parsed = extractJsonObject(text)
  const rawName = pickKey(parsed, ['name', '姓名', 'canonicalName'])
  const name = stripOuterQuotes(cleanString(typeof rawName === 'string' ? rawName : '', 120))
    || (typeof existingProfile?.name === 'string' ? existingProfile.name : query)
  const bookNormalized = normalizeText(chapters.map((chapter) => chapter.text).join('\n'))
  const verify = makeEvidenceVerifier(bookNormalized)

  const topics = {}
  for (const field of TOPIC_FIELDS) {
    topics[field.key] = sanitizeTopic(pickKey(parsed, field.alt), verify)
  }
  const relationships = sanitizeRelationships(pickKey(parsed, ['relationships', '关系']), verify)
  const hasEvidence = Object.values(topics).some((value) => value !== null) || relationships.length > 0
  if (!hasEvidence) {
    throw new AppError('AI_NO_EVIDENCE', '模型返回的内容没有通过原文核对，未保存任何无依据的信息。可以重试，或改用更完整的人名后再分析。', 422)
  }
  const aliases = sanitizeAliases(pickKey(parsed, ['aliases', 'alias', '别名']), name, query, bookNormalized, existingProfile)

  const now = new Date().toISOString()
  const previousFrom = existingProfile
    ? (Array.isArray(existingProfile.analyzedFrom) ? existingProfile.analyzedFrom : [existingProfile.analyzedFrom].filter(Boolean))
    : []
  const analyzedFrom = [...new Set([...previousFrom, query].map((value) => cleanString(value, 120)).filter(Boolean))].slice(0, 20)
  const id = existingProfile && /^[a-z0-9][a-z0-9-]{1,80}$/.test(existingProfile.id)
    ? existingProfile.id
    : `character-${sha256(normalizeText(name) || name).slice(0, 16)}`

  const evidenceScope = {
    mode: evidence.mode,
    totalChapters: chapters.length,
    includedChapters: [...evidence.ranges.keys()].map((chapterIndex) => chapterIndex + 1),
    totalOccurrences: occurrences.length,
    excerptCount: evidence.excerptCount,
    evidenceChars: evidence.evidenceChars,
    bookChars: evidence.totalChars,
    contextWindowTokens: contextWindow || null,
  }
  const profile = {
    schema: 1,
    id,
    name,
    aliases,
    identity: topics.identity,
    appearance: topics.appearance,
    clothing: topics.clothing,
    personality: topics.personality,
    relationships,
    analyzedFrom,
    bookTitle: typeof source.book.title === 'string' ? source.book.title : '',
    createdAt: typeof existingProfile?.createdAt === 'string' ? existingProfile.createdAt : now,
    updatedAt: now,
    analysis: {
      provider: selection.provider,
      model: selection.model,
      analyzedAt: now,
      evidenceScope,
    },
  }
  await library.saveProfile(bookId, profile)
  return { profile, evidenceScope }
}
