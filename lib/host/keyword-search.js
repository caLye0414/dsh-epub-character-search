/**
 * Keyword-candidate ranking for oral-plot lookups.
 *
 * Pure function over the local search index: no file I/O, no model calls.
 * A caller supplies 1..8 short spoken keywords such as ["钟楼", "旧皮箱",
 * "约定"]. Every occurrence of every keyword inside the allowed chapters is a
 * seed. Around each seed we look at a fixed original-text window (roughly 260
 * characters before and 420 after, always including the seed word itself) and
 * score how much of the keyword set that window explains:
 *
 *   - rare keywords weigh more (IDF-style weight from occurrences in scope);
 *   - matching several distinct keywords in one window is preferred;
 *   - repeating the same keyword inside a window never inflates its score,
 *     and duplicate input keywords are de-duplicated before weighting;
 *   - a keyword missing from the window lowers both coverage and score.
 *
 * Seeds whose windows overlap are collapsed to the highest-scoring one, so one
 * region yields one candidate while a chapter may still yield several
 * non-adjacent candidates.
 */
import {
  AppError, normalizeText, unpackOffsets,
} from './util.js'
import { assertIndexShape, findTermPositions } from './search-index.js'

/** Limits shared by the keyword candidate search (deterministic, testable). */
export const KEYWORD_LIMITS = Object.freeze({
  maxKeywords: 8,
  maxNormalizedKeywordChars: 400,
  occurrenceCapPerKeyword: 2000,
  defaultLimit: 8,
  maxLimit: 50,
  windowBeforeChars: 260,
  windowAfterChars: 420,
  // One radius covers both sides of the scoring window when a caller builds a
  // preview around the returned anchor: 420 >= 260 before, and 420 after.
  previewRadius: 420,
})

/**
 * Score = 100 * (0.85 * weighted keyword coverage + 0.15 * distinct keyword
 * coverage). Weighted coverage is the primary signal; the secondary term
 * makes a window that contains several distinct keywords (even common ones)
 * preferable to one that repeats a single keyword.
 */
export const KEYWORD_SCORE_WEIGHTS = Object.freeze({
  weightedCoverage: 0.85,
  distinctCoverage: 0.15,
})

/**
 * Normalize the optional chapter allow-list.
 * `null`/`undefined` = no filter, Set = used as-is, array = converted.
 * @param {Set<number>|number[]|null|undefined} allowedChapters
 * @returns {Set<number>|{has:(chapterIndex:number)=>boolean}|null}
 */
function normalizeAllowedChapters(allowedChapters) {
  if (allowedChapters == null) return null
  if (allowedChapters instanceof Set) return allowedChapters
  if (Array.isArray(allowedChapters)) return new Set(allowedChapters)
  if (typeof allowedChapters.has === 'function') return allowedChapters
  throw new TypeError('allowedChapters 必须是 Set<number>、数字数组或 null。')
}

/**
 * Clean the raw keyword list: keep strings only, trim, ignore entries that
 * normalize to nothing, de-duplicate by normalized form and keep the first
 * original display spelling. Throws AppError for invalid *input* shape
 * (too many unique keywords, one keyword beyond the length bound).
 * @param {string|string[]|null|undefined} rawKeywords
 * @returns {{ keywords: Array<{ display: string, normalized: string }>, notes: string[] }}
 */
function prepareKeywords(rawKeywords) {
  const entries = typeof rawKeywords === 'string'
    ? [rawKeywords]
    : (Array.isArray(rawKeywords) ? rawKeywords : [])
  const keywords = []
  const seen = new Set()
  const notes = []
  let ignoredEmpty = 0
  let duplicates = 0

  for (const entry of entries) {
    if (typeof entry !== 'string') {
      if (entry != null) ignoredEmpty += 1
      continue
    }
    const display = entry.trim()
    if (!display) {
      ignoredEmpty += 1
      continue
    }
    const normalized = normalizeText(display)
    if (!normalized) {
      ignoredEmpty += 1
      continue
    }
    if (normalized.length > KEYWORD_LIMITS.maxNormalizedKeywordChars) {
      const shortDisplay = display.length > 24 ? `${display.slice(0, 24)}…` : display
      throw new AppError(
        'KEYWORD_TOO_LONG',
        `关键词「${shortDisplay}」过长：单个关键词规范化后最多 ${KEYWORD_LIMITS.maxNormalizedKeywordChars} 个字符，请只保留简短关键词。`,
        400,
      )
    }
    if (seen.has(normalized)) {
      duplicates += 1
      continue
    }
    seen.add(normalized)
    keywords.push({ display, normalized })
  }

  if (keywords.length > KEYWORD_LIMITS.maxKeywords) {
    throw new AppError(
      'KEYWORDS_TOO_MANY',
      `关键词最多 ${KEYWORD_LIMITS.maxKeywords} 个，当前去重后有 ${keywords.length} 个，请合并或删减。`,
      400,
    )
  }
  if (ignoredEmpty > 0) notes.push('已忽略空关键词。')
  if (duplicates > 0) notes.push('已去除重复关键词。')
  return { keywords, notes }
}

/** Clamp a caller-supplied candidate limit into [0, maxLimit]. */
function normalizeLimit(limit) {
  if (!Number.isFinite(limit)) return KEYWORD_LIMITS.defaultLimit
  const value = Math.trunc(limit)
  if (value < 0) return 0
  return Math.min(value, KEYWORD_LIMITS.maxLimit)
}

/** First index whose `field` is >= target (list sorted ascending by field). */
function lowerBoundByStart(list, target, field = 'start') {
  let low = 0
  let high = list.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (list[mid][field] < target) low = mid + 1
    else high = mid
  }
  return low
}

/** Whether any occurrence in a start-sorted list intersects [winStart, winEnd). */
function listHitsWindow(list, winStart, winEnd) {
  if (list.length === 0) return false
  const at = lowerBoundByStart(list, winStart)
  if (at < list.length) {
    const next = list[at]
    if (next.start < winEnd && next.end > winStart) return true
  }
  if (at > 0) {
    const previous = list[at - 1]
    if (previous.start < winEnd && previous.end > winStart) return true
  }
  return false
}

/**
 * Rank keyword candidates inside the allowed chapters.
 *
 * @param {object} index parsed local search index (see search-index.js)
 * @param {string[]|string} rawKeywords 1..8 short keywords in the user's own
 *   words. Empty / non-string entries are ignored; duplicates are removed by
 *   normalized form and the first original spelling is kept for display.
 * @param {{ limit?: number, allowedChapters?: Set<number>|number[]|null }} [options]
 * @returns {{
 *   hits: Array<{
 *     chapterIndex: number, start: number, end: number, term: string,
 *     matchedKeywords: string[], missingKeywords: string[],
 *     score: number, coverage: number, previewRadius: number,
 *     windowStart: number, windowEnd: number,
 *   }>,
 *   total: number,
 *   keywords: string[],
 *   notes: string[],
 * }}
 *   `start`/`end` are the anchor keyword's original-text offsets (highlight
 *   these, not the whole window); `windowStart`/`windowEnd` delimit the
 *   scoring window for callers that want a wider preview. `hits` is sorted by
 *   score descending (ties: coverage, matched count, reading order) and
 *   sliced to `limit`; `total` is the number of de-duplicated candidates
 *   before that slice.
 */
export function findKeywordCandidates(index, rawKeywords, options = {}) {
  assertIndexShape(index)
  const { limit = KEYWORD_LIMITS.defaultLimit, allowedChapters = null } = options ?? {}
  const allowed = normalizeAllowedChapters(allowedChapters)
  const take = normalizeLimit(limit)
  const { keywords, notes } = prepareKeywords(rawKeywords)
  const keywordDisplays = keywords.map((keyword) => keyword.display)
  const result = (hits, total) => ({ hits, total, keywords: keywordDisplays, notes })

  if (keywords.length === 0) return result([], 0)

  const keywordCount = keywords.length
  const occurrenceCap = KEYWORD_LIMITS.occurrenceCapPerKeyword
  const mapsCache = new Map()
  const mapsFor = (chapterIndex) => {
    if (mapsCache.has(chapterIndex)) return mapsCache.get(chapterIndex)
    const chapter = index.chapters[chapterIndex]
    let maps
    try {
      maps = { starts: unpackOffsets(chapter.starts), ends: unpackOffsets(chapter.ends) }
    } catch {
      throw new AppError('INDEX_CORRUPT', '本地索引的位置映射损坏，请点击“重建索引”。', 409)
    }
    if (maps.starts.length !== chapter.normalized.length || maps.ends.length !== chapter.normalized.length) {
      throw new AppError('INDEX_CORRUPT', '本地索引的位置映射长度不符，请点击“重建索引”。', 409)
    }
    mapsCache.set(chapterIndex, maps)
    return maps
  }

  // Every occurrence of every keyword inside the allowed chapters becomes a
  // seed. Original-text offsets come from the same offset maps as lookup.
  const keywordOccurrences = []
  const occurrenceCounts = []
  for (let k = 0; k < keywordCount; k += 1) {
    const keyword = keywords[k]
    const positions = findTermPositions(index, keyword.normalized, occurrenceCap + 1, Infinity, allowed)
    let usable = positions
    if (positions.length > occurrenceCap) {
      usable = positions.slice(0, occurrenceCap)
      notes.push(`关键词「${keyword.display}」在允许范围内出现超过 ${occurrenceCap} 次，仅使用最早的 ${occurrenceCap} 处出现参与候选评分与稀有度权重估算。`)
    }
    const records = []
    for (const hit of usable) {
      const maps = mapsFor(hit.chapterIndex)
      const last = hit.pos + keyword.normalized.length - 1
      const start = maps.starts[hit.pos]
      const end = maps.ends[last]
      if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) {
        throw new AppError('INDEX_CORRUPT', '本地索引的位置映射无效，请点击“重建索引”。', 409)
      }
      records.push({ chapterIndex: hit.chapterIndex, start, end })
    }
    keywordOccurrences.push(records)
    occurrenceCounts.push(records.length)
  }

  const totalOccurrences = occurrenceCounts.reduce((sum, count) => sum + count, 0)
  if (totalOccurrences === 0) {
    notes.push('允许范围内没有找到任何关键词。')
    return result([], 0)
  }

  // IDF-style weight: a keyword that occurs less often in scope weighs more.
  // weight_k = ln(1 + (totalOccurrences + 1) / (occurrences_k + 1)).
  const weights = occurrenceCounts.map((count) => Math.log(1 + (totalOccurrences + 1) / (count + 1)))
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0)

  // Per-chapter occurrence lists for "is keyword j inside this window?" checks.
  const chapterData = new Map()
  for (let k = 0; k < keywordCount; k += 1) {
    for (const occurrence of keywordOccurrences[k]) {
      let data = chapterData.get(occurrence.chapterIndex)
      if (!data) {
        const chapter = index.chapters[occurrence.chapterIndex]
        const maps = mapsFor(occurrence.chapterIndex)
        const mapEnd = maps.ends.length > 0 ? maps.ends[maps.ends.length - 1] : 0
        const declared = chapter && Number.isFinite(chapter.length) && chapter.length >= 0 ? chapter.length : mapEnd
        data = { length: Math.max(declared, mapEnd), lists: Array.from({ length: keywordCount }, () => []) }
        chapterData.set(occurrence.chapterIndex, data)
      }
      data.lists[k].push({ start: occurrence.start, end: occurrence.end })
    }
  }
  for (const data of chapterData.values()) {
    for (const list of data.lists) list.sort((a, b) => a.start - b.start || a.end - b.end)
  }

  // Score one candidate per seed occurrence.
  const scored = []
  for (let k = 0; k < keywordCount; k += 1) {
    const seedDisplay = keywords[k].display
    for (const occurrence of keywordOccurrences[k]) {
      const data = chapterData.get(occurrence.chapterIndex)
      const winStart = Math.max(0, occurrence.start - KEYWORD_LIMITS.windowBeforeChars)
      const winEnd = Math.min(
        Math.max(data.length, occurrence.end),
        occurrence.end + KEYWORD_LIMITS.windowAfterChars,
      )
      let weightedMatched = 0
      const matchedKeywords = []
      const missingKeywords = []
      for (let j = 0; j < keywordCount; j += 1) {
        if (listHitsWindow(data.lists[j], winStart, winEnd)) {
          weightedMatched += weights[j]
          matchedKeywords.push(keywords[j].display)
        } else {
          missingKeywords.push(keywords[j].display)
        }
      }
      const weightedCoverage = weightTotal > 0 ? weightedMatched / weightTotal : 0
      const distinctCoverage = matchedKeywords.length / keywordCount
      const rawScore = 100 * (
        KEYWORD_SCORE_WEIGHTS.weightedCoverage * weightedCoverage
        + KEYWORD_SCORE_WEIGHTS.distinctCoverage * distinctCoverage
      )
      scored.push({
        chapterIndex: occurrence.chapterIndex,
        start: occurrence.start,
        end: occurrence.end,
        term: seedDisplay,
        matchedKeywords,
        missingKeywords,
        score: Math.round(rawScore * 100) / 100,
        coverage: Math.round(weightedCoverage * 100),
        previewRadius: KEYWORD_LIMITS.previewRadius,
        windowStart: winStart,
        windowEnd: winEnd,
      })
    }
  }

  // Highest score first; deterministic tie-breaks (weighted coverage, distinct
  // matches, reading order, longer anchor, then term spelling).
  scored.sort((a, b) => (b.score - a.score)
    || (b.coverage - a.coverage)
    || (b.matchedKeywords.length - a.matchedKeywords.length)
    || (a.chapterIndex - b.chapterIndex)
    || (a.start - b.start)
    || (b.end - a.end)
    || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0))

  // Overlap suppression: walk candidates best-first and keep a candidate only
  // when its scoring window does not overlap any already-kept window in the
  // same chapter. Accepted windows per chapter stay disjoint and sorted by
  // windowStart, so a binary search finds any overlapping neighbour.
  const accepted = []
  const acceptedByChapter = new Map()
  for (const candidate of scored) {
    let kept = acceptedByChapter.get(candidate.chapterIndex)
    if (!kept) {
      kept = []
      acceptedByChapter.set(candidate.chapterIndex, kept)
    }
    const at = lowerBoundByStart(kept, candidate.windowStart, 'windowStart')
    const previous = at > 0 ? kept[at - 1] : null
    const next = at < kept.length ? kept[at] : null
    if (previous && previous.windowEnd > candidate.windowStart) continue
    if (next && next.windowStart < candidate.windowEnd) continue
    kept.splice(at, 0, candidate)
    accepted.push(candidate)
  }

  return result(accepted.slice(0, Math.max(0, take)), accepted.length)
}

export default findKeywordCandidates
