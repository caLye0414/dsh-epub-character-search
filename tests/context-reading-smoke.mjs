// v1.4: chapter-hint scoped lookup, keyword candidates, bounded context reading,
// continuation cursors, progress/spoiler policy and ambiguity integration.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLibrary } from '../lib/host/library.js'
import { READ_TOOL_NAME, registerAgentIntegration } from '../lib/host/agent.js'
import { decodeCursor, encodeCursor } from '../lib/host/context-window.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const manyBytes = await fs.readFile(path.join(here, 'fixtures/many.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-read-test-'))
const dataDir = path.join(tmp, 'data')
const rootDir = path.join(tmp, '书库')
try {
  const library = createLibrary({ dataDir })
  await library.setRoot(rootDir)
  const sampleId = (await library.importEpub(sampleBytes, 'sample.epub')).book.id
  const manyId = (await library.importEpub(manyBytes, 'many.epub')).book.id
  const tools = new Map()
  let skill = null
  registerAgentIntegration({
    tools: { register(tool) { tools.set(tool.name, tool) } },
    skills: { register(value) { skill = value } },
  }, { library })
  const lookup = tools.get('epub_lookup')
  const read = tools.get('epub_read_context')
  const contextTool = tools.get('epub_reading_context')
  assert.ok(lookup && read && contextTool)
  assert.equal(read.name, READ_TOOL_NAME)
  assert.ok(skill.content.includes('epub_read_context'))
  assert.ok(skill.content.includes('keywords'))

  await library.setActiveBook('测试之书')
  const sampleOutlineBook = await library.getBook(sampleId)
  assert.equal(sampleOutlineBook.chapters[0].chapterLabel, '目录单元 1 · 第一章 初到雾港')
  assert.equal(sampleOutlineBook.chapters[1].chapterLabel, '目录单元 2 · 第二章 钟楼下的约定')

  // 1. Keyword candidate mode: several spoken-style words rank co-occurring passages first.
  const kw = await lookup.execute({ keywords: ['哈利', '猫头鹰'], kind: 'text', limit: 5, context: 120 })
  assert.equal(kw.mode, 'keywords')
  assert.equal(kw.book.id, sampleId)
  assert.equal(kw.total, 2)
  assert.equal(kw.hits.length, 2)
  const top = kw.hits[0]
  assert.equal(top.chapterNumber, 2, 'the passage containing both keywords ranks first')
  assert.equal(top.coverage, 100)
  assert.deepEqual([...top.matchedKeywords].sort(), ['哈利', '猫头鹰'].sort())
  assert.equal(top.missingKeywords.length, 0)
  assert.ok(top.chapterLabel.startsWith('目录单元 2 · '))
  assert.ok(top.preview.match.includes('哈利'))
  assert.ok((top.preview.before + top.preview.match + top.preview.after).includes('猫头鹰'))
  assert.ok(kw.hits[1].missingKeywords.includes('猫头鹰'))
  assert.ok(kw.hits[1].coverage < kw.hits[0].coverage)
  const kwText = lookup.output.render({}, kw)[0].text
  assert.ok(kwText.includes('关键词候选 2 个候选段落'))
  assert.ok(kwText.includes('匹配关键词：'))
  assert.ok(kwText.includes('请将可信候选的 chapterNumber/start/end 传给 epub_read_context'))
  const kwMeta = lookup.output.presentationMeta({}, kw)
  assert.equal(kwMeta.mode, 'keywords')
  assert.equal(kwMeta.openable, false, 'multi-keyword ranking is not a single-query page jump')
  assert.deepEqual(kwMeta.keywords, ['哈利', '猫头鹰'])
  assert.equal(kwMeta.firstHit.chapterNumber, 2)
  assert.ok(kwMeta.firstHit.chapterLabel)
  const kwOne = await lookup.execute({ keywords: ['哈利', '猫头鹰'], limit: 1 })
  assert.equal(kwOne.hits.length, 1)
  assert.equal(kwOne.total, 2)
  assert.equal(kwOne.truncated, true)
  const kwNone = await lookup.execute({ keywords: ['火星人甲乙丙'] })
  assert.equal(kwNone.total, 0)
  assert.ok(lookup.output.render({}, kwNone)[0].text.includes('关键词候选没有命中'))
  await assert.rejects(() => lookup.execute({ keywords: '哈利' }), (error) => error.code === 'KEYWORDS_INVALID')
  await assert.rejects(
    () => lookup.execute({ keywords: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬'] }),
    (error) => error.code === 'KEYWORDS_INVALID',
  )
  await assert.rejects(() => lookup.execute({ query: '   ' }), (error) => error.code === 'QUERY_REQUIRED')
  const plain = await lookup.execute({ query: '哈利', limit: 1 })
  assert.equal(plain.mode, 'keyword')
  assert.equal(lookup.output.presentationMeta({}, plain).openable, true)

  // 2. Human chapter hints and directory-unit ranges scope query lookup.
  const allHarry = await lookup.execute({ query: '哈利', limit: 20, context: 40 })
  const ch1 = await lookup.execute({ query: '哈利', chapter: '第一章 初到雾港', limit: 20, context: 40 })
  assert.equal(ch1.chapterResolution.status, 'matched')
  assert.equal(ch1.chapterResolution.candidates[0].chapterNumber, 1)
  assert.ok(ch1.total > 0)
  assert.ok(ch1.hits.every((hit) => hit.chapterNumber === 1))
  assert.equal(ch1.total, allHarry.hits.filter((hit) => hit.chapterNumber === 1).length)
  const ch1ByNumber = await lookup.execute({ query: '哈利', chapter: '第1章', limit: 20 })
  assert.equal(ch1ByNumber.chapterResolution.status, 'matched')
  assert.equal(ch1ByNumber.total, ch1.total)
  assert.ok(lookup.output.render({}, ch1)[0].text.includes('章节提示“第一章 初到雾港”定位到 目录单元 1'))
  const ch2Unit = await lookup.execute({ query: '哈利', chapter: 2, limit: 20 })
  assert.equal(ch2Unit.chapterResolution.status, 'matched')
  assert.ok(ch2Unit.hits.length > 0)
  assert.ok(ch2Unit.hits.every((hit) => hit.chapterNumber === 2))
  const unit2Range = await lookup.execute({ query: '哈利', chapterRange: { from: 2, to: 2 }, limit: 20 })
  assert.equal(unit2Range.chapterScope.kind, 'range')
  assert.equal(unit2Range.chapterScope.from, 2)
  assert.equal(unit2Range.chapterScope.to, 2)
  assert.equal(unit2Range.total, ch2Unit.total)
  const noChapter = await lookup.execute({ query: '哈利', chapter: '第999章' })
  assert.equal(noChapter.total, 0)
  assert.equal(noChapter.chapterResolution.status, 'none')
  assert.ok(lookup.output.render({}, noChapter)[0].text.includes('没有匹配到目录单元'))
  await assert.rejects(
    () => lookup.execute({ query: '哈利', chapterRange: { from: 2, to: 1 } }),
    (error) => error.code === 'CHAPTER_RANGE_INVALID',
  )
  await assert.rejects(
    () => lookup.execute({ query: '哈利', chapter: 1, chapterRange: { from: 1, to: 1 } }),
    (error) => error.code === 'CHAPTER_SCOPE_CONFLICT',
  )

  // 3. Reading around an anchor is exact, bounded and source-identical.
  const anchorHit = ch1.hits[0]
  const raw = await library.getChapter(sampleId, anchorHit.chapterIndex)
  const near = await read.execute({
    chapter: anchorHit.chapterNumber, start: anchorHit.start, end: anchorHit.end,
    beforeChars: 20, afterChars: 30,
  })
  const expectedStart = Math.max(0, anchorHit.start - 20)
  const expectedEnd = Math.min(raw.text.length, anchorHit.end + 30)
  assert.equal(near.returnedChars, expectedEnd - expectedStart)
  assert.equal(near.chunks.length, 1)
  assert.equal(near.chunks[0].from, expectedStart)
  assert.equal(near.chunks[0].to, expectedEnd)
  assert.equal(near.chunks[0].text, raw.text.slice(expectedStart, expectedEnd))
  assert.equal(near.chunks[0].containsAnchor, true)
  assert.deepEqual({ start: near.anchor.start, end: near.anchor.end }, { start: anchorHit.start, end: anchorHit.end })
  assert.equal(near.primaryChapterLabel, anchorHit.chapterLabel)
  assert.equal(near.unreadBeforeChars, expectedStart)
  assert.equal(near.remainingAfterChars, raw.text.length - expectedEnd)
  assert.ok(near.nextCursor, 'the rest of the chapter is reachable by cursor')
  assert.equal(near.maxChars, 12000)
  assert.equal(near.chunks[0].text.includes(anchorHit.preview.match), true)
  const nearText = read.output.render({}, near)[0].text
  assert.ok(nearText.includes(`本次返回 ${near.returnedChars} 字原文`))
  assert.ok(nearText.includes('【原文开始】'))
  assert.ok(nearText.includes('【原文结束】'))
  assert.ok(nearText.includes(near.chunks[0].text))
  assert.ok(nearText.includes('nextCursor: '))
  const nearMeta = read.output.presentationMeta({}, near)
  assert.equal(nearMeta.tool, 'read')
  assert.equal(nearMeta.hasMore, true)
  assert.equal(nearMeta.primaryChapterNumber, 1)
  assert.equal(nearMeta.chapters[0].from, expectedStart)
  assert.equal(nearMeta.anchorStart, anchorHit.start)

  // 4. Cursor continuation walks forward without overlap or gaps to the end of the plan.
  let cursor = near.nextCursor
  let collected = ''
  let steps = 0
  for (;;) {
    const part = await read.execute({ cursor, maxChars: 256 })
    assert.equal(part.continued, true)
    assert.equal(part.unreadBeforeChars, 0)
    assert.equal(part.progressApplied, null)
    collected += part.chunks.map((chunk) => chunk.text).join('')
    steps += 1
    if (!part.nextCursor) break
    cursor = part.nextCursor
    assert.ok(steps < 20)
  }
  assert.equal(collected, raw.text.slice(expectedEnd))
  assert.ok(steps <= 2)
  await assert.rejects(
    () => read.execute({ cursor: near.nextCursor, chapter: 1 }),
    (error) => error.code === 'CURSOR_CONFLICT',
  )
  await assert.rejects(
    () => read.execute({ cursor: near.nextCursor, maxChars: 100 }),
    (error) => error.code === 'CONTEXT_ARGUMENT_INVALID',
  )
  await assert.rejects(() => read.execute({ cursor: 'not-a-cursor' }), (error) => error.code === 'CURSOR_INVALID')
  await assert.rejects(
    () => read.execute({ cursor: near.nextCursor, book: manyId }),
    (error) => error.code === 'CURSOR_BOOK_MISMATCH',
  )

  // 5. Whole-chapter, range and neighbour reads stay within the character budget.
  const whole = await read.execute({ chapter: 1 })
  assert.equal(whole.returnedChars, raw.text.length)
  assert.equal(whole.chunks[0].text, raw.text)
  assert.equal(whole.nextCursor, null)
  assert.equal(whole.remainingAfterChars, 0)
  const rangeRead = await read.execute({ chapterRange: { from: 1, to: 2 }, maxChars: 256 })
  assert.equal(rangeRead.returnedChars, 256)
  assert.equal(rangeRead.chunks.length, 2)
  assert.equal(rangeRead.chunks[0].chapterNumber, 1)
  assert.equal(rangeRead.chunks[1].chapterNumber, 2)
  assert.equal(rangeRead.remainingAfterChars, 351 - 256)
  assert.ok(rangeRead.nextCursor)
  const rangeRest = await read.execute({ cursor: rangeRead.nextCursor, maxChars: 256 })
  assert.equal(rangeRest.continued, true)
  assert.equal(rangeRest.nextCursor, null)
  assert.equal(
    rangeRead.chunks.map((chunk) => chunk.text).join('') + rangeRest.chunks.map((chunk) => chunk.text).join(''),
    raw.text + (await library.getChapter(sampleId, 1)).text,
  )
  const neighbors = await read.execute({
    chapter: anchorHit.chapterNumber, start: anchorHit.start, end: anchorHit.end,
    beforeChars: 20, afterChars: 30, chaptersBefore: 0, chaptersAfter: 1, maxChars: 300,
  })
  assert.equal(neighbors.returnedChars, 300, 'neighbour expansion uses the whole budget')
  assert.equal(neighbors.clippedByProgress, false)
  assert.ok(neighbors.chunks.length >= 2, 'the budget window continues into the next directory unit')
  assert.ok(neighbors.chunks.some((chunk) => chunk.containsAnchor))
  const neighborStart = neighbors.chunks[0].from
  assert.ok(neighborStart <= expectedStart, 'neighbour expansion never starts after the immediate anchor window')
  assert.ok(neighbors.returnedChars > near.returnedChars, 'neighbour expansion uses spare budget beyond the immediate window')
  assert.ok(neighbors.chunks.reduce((sum, chunk) => sum + chunk.text.length, 0) === neighbors.returnedChars)

  // 6. Progress gates read_context and can only be crossed with explicit per-call consent.
  await contextTool.execute({ action: 'set_progress', chapter: 1 })
  await assert.rejects(() => read.execute({ chapter: 2 }), (error) => error.code === 'PROGRESS_BLOCKED')
  const hiddenHint = await lookup.execute({ query: '哈利', chapter: '第2章' })
  assert.equal(hiddenHint.total, 0)
  assert.equal(hiddenHint.chapterResolution.status, 'none')
  assert.equal(hiddenHint.chapterResolution.candidates.length, 0, 'a hint beyond progress does not reveal later chapter titles')
  assert.ok(!lookup.output.render({}, hiddenHint)[0].text.includes('钟楼下的约定'))
  const clippedRange = await read.execute({ chapterRange: { from: 1, to: 2 } })
  assert.equal(clippedRange.clippedByProgress, true)
  assert.ok(clippedRange.chunks.every((chunk) => chunk.chapterNumber === 1))
  assert.equal(clippedRange.returnedChars, 213)
  await assert.rejects(
    () => read.execute({ chapterRange: { from: 2, to: 2 } }),
    (error) => error.code === 'PROGRESS_BLOCKED',
  )
  const clipped = await read.execute({
    chapter: anchorHit.chapterNumber, start: anchorHit.start, end: anchorHit.end,
    beforeChars: 20, afterChars: 30, chaptersAfter: 1, maxChars: 300,
  })
  assert.equal(clipped.clippedByProgress, true)
  assert.ok(clipped.chunks.every((chunk) => chunk.chapterNumber === 1))
  assert.equal(clipped.returnedChars, 213, 'the plan is clipped at the end of the allowed directory unit')
  assert.ok(read.output.render({}, clipped)[0].text.includes('被当前阅读进度截断'))
  const ahead = await read.execute({ chapterRange: { from: 1, to: 2 }, maxChars: 256, allowAhead: true })
  assert.equal(ahead.progressApplied, null)
  assert.equal(ahead.progressBypassed, true)
  assert.equal(ahead.returnedChars, 256)
  assert.ok(ahead.nextCursor)
  assert.ok(ahead.chunks.some((chunk) => chunk.chapterNumber === 2))
  assert.ok(read.output.render({}, ahead)[0].text.includes('已按用户明确要求越过已保存的阅读进度'))
  await assert.rejects(
    () => read.execute({ cursor: ahead.nextCursor, maxChars: 256 }),
    (error) => error.code === 'CURSOR_PROGRESS_CHANGED',
  )
  const aheadRest = await read.execute({ cursor: ahead.nextCursor, maxChars: 256, allowAhead: true })
  assert.equal(aheadRest.progressBypassed, true)
  assert.equal(aheadRest.continued, true)
  await contextTool.execute({ action: 'clear_progress' })

  // 7. The larger fixture exercises budget overflow and cross-chapter windows.
  await library.setActiveBook('多次出场之书')
  const manyDetail = await library.getBook(manyId)
  assert.equal(manyDetail.chapters[0].charCount, 572)
  const manyHit = (await lookup.execute({ query: '林舟', chapter: 1, limit: 1, context: 60 })).hits[0]
  await assert.rejects(
    () => read.execute({ chapter: manyHit.chapterNumber, start: manyHit.start, end: manyHit.end, maxChars: 256 }),
    (error) => error.code === 'CONTEXT_WINDOW_TOO_LARGE',
  )
  const bounded = await read.execute({
    chapter: manyHit.chapterNumber, start: manyHit.start, end: manyHit.end,
    beforeChars: 80, afterChars: 120, chaptersBefore: 1, chaptersAfter: 1, maxChars: 400,
  })
  assert.equal(bounded.returnedChars, 400)
  assert.ok(bounded.nextCursor)
  assert.ok(bounded.totalPlanChars >= 572)
  const boundedText = read.output.render({}, bounded)[0].text
  assert.ok(boundedText.includes('本次返回 400 字原文（maxChars=400）'))
  await assert.rejects(
    () => read.execute({ chapter: 1, start: 0, end: 5, chaptersBefore: -1 }),
    (error) => error.code === 'CONTEXT_ARGUMENT_INVALID',
  )
  await assert.rejects(() => read.execute({ chapter: 1, end: 8 }), (error) => error.code === 'CONTEXT_ARGUMENT_INVALID')

  // 8. Ambiguous printed chapter numbers: lookup searches all candidates; read asks for a choice.
  const chaptersFile = path.join(rootDir, manyId, 'chapters.json')
  const manifest = JSON.parse(await fs.readFile(chaptersFile, 'utf8'))
  manifest.chapters[0].title = '1'
  manifest.chapters[1].title = '1'
  await fs.writeFile(chaptersFile, JSON.stringify(manifest))
  await library.rebuildIndex(manyId)
  const ambiguous = await lookup.execute({ query: '林舟', chapter: '第1章', limit: 20 })
  assert.equal(ambiguous.chapterResolution.status, 'ambiguous')
  assert.deepEqual(ambiguous.chapterResolution.candidates.map((item) => item.chapterNumber), [1, 2])
  assert.deepEqual([...new Set(ambiguous.hits.map((hit) => hit.chapterNumber))].sort(), [1, 2])
  assert.ok(lookup.output.render({}, ambiguous)[0].text.includes('匹配 2 个目录单元'))
  await assert.rejects(() => read.execute({ chapter: '第1章' }), (error) => error.code === 'CHAPTER_AMBIGUOUS')
  await assert.rejects(
    () => contextTool.execute({ action: 'set_progress', chapter: '第1章' }),
    (error) => error.code === 'CHAPTER_AMBIGUOUS',
  )
  const chosen = await read.execute({ chapter: 2 })
  assert.equal(chosen.primaryChapterNumber, 2)
  assert.ok(chosen.chunks.every((chunk) => chunk.chapterNumber === 2))
  const byTitle = await contextTool.execute({ action: 'set_progress', chapter: '第三回' }).catch((error) => error)
  assert.equal(byTitle.code, 'CHAPTER_NOT_FOUND')
  await assert.rejects(() => read.execute({}), (error) => error.code === 'CHAPTER_REQUIRED')

  // 9. Progress must not turn a genuinely ambiguous hint into a confident single match.
  await contextTool.execute({ action: 'set_progress', chapter: 1 })
  const hiddenAmbiguity = await lookup.execute({ query: '林舟', chapter: '第1章', limit: 20 })
  assert.equal(hiddenAmbiguity.chapterResolution.status, 'ambiguous')
  assert.equal(hiddenAmbiguity.chapterResolution.restrictedByProgress, true)
  assert.deepEqual(hiddenAmbiguity.chapterResolution.candidates.map((item) => item.chapterNumber), [1])
  assert.ok(hiddenAmbiguity.total > 0)
  assert.ok(hiddenAmbiguity.hits.every((hit) => hit.chapterNumber === 1))
  const hiddenAmbiguityText = lookup.output.render({}, hiddenAmbiguity)[0].text
  assert.ok(hiddenAmbiguityText.includes('在当前阅读进度内只列出 1 个候选'))
  assert.ok(!hiddenAmbiguityText.includes('定位到'))
  await assert.rejects(
    () => read.execute({ chapter: '第1章' }),
    (error) => error.code === 'CHAPTER_AMBIGUOUS' && error.details?.restrictedByProgress === true
      && error.message.includes('可能还有其他匹配未显示'),
    'read_context must ask for clarification instead of picking the earlier visible candidate',
  )
  const aheadAmbiguity = await lookup.execute({ query: '林舟', chapter: '第1章', limit: 20, allowAhead: true })
  assert.equal(aheadAmbiguity.chapterResolution.status, 'ambiguous')
  assert.equal(aheadAmbiguity.chapterResolution.restrictedByProgress, false)
  assert.deepEqual(aheadAmbiguity.chapterResolution.candidates.map((item) => item.chapterNumber), [1, 2])

  // 10. Unsigned cursor metadata is validated against the real plan and progress.
  //     A token cannot be edited to point at a later chapter's label while
  //     keeping the original (in-progress) text window.
  const honest = await read.execute({ chapter: 1, maxChars: 256 })
  assert.ok(honest.nextCursor)
  const honestDecoded = decodeCursor(honest.nextCursor)
  assert.equal(honestDecoded.primaryChapterIndex, 0)
  const forged = { ...honestDecoded, primaryChapterIndex: 1 }
  delete forged.focusFromIndex
  delete forged.focusToIndex
  const forgedToken = encodeCursor(forged)
  await assert.rejects(
    () => read.execute({ cursor: forgedToken, maxChars: 256 }),
    (error) => error.code === 'CURSOR_PROGRESS_CHANGED',
    'cursor metadata naming a later unit must not be accepted under progress',
  )
  const forgedAnchored = { ...honestDecoded, anchorStartAbs: 0, anchorEndAbs: 1 }
  delete forgedAnchored.focusFromIndex
  delete forgedAnchored.focusToIndex
  await assert.rejects(
    () => read.execute({ cursor: encodeCursor(forgedAnchored), maxChars: 256 }),
    (error) => error.code === 'CURSOR_INVALID',
    'stripped plan metadata is rejected even when the token still decodes',
  )
  await contextTool.execute({ action: 'clear_progress' })

  console.log('context reading integration tests passed:', {
    keywordTotal: kw.total, topCoverage: top.coverage, anchorChar: anchorHit.chapterChar,
    nearChars: near.returnedChars, cursorSteps: steps, neighborChars: neighbors.returnedChars,
    ambiguousCandidates: ambiguous.chapterResolution.candidates.length,
  })
} finally {
  await fs.rm(tmp, { recursive: true, force: true })
}
