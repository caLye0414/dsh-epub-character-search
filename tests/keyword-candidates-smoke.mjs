// Smoke tests for v1.4.0 module C:
//   1. optional allowedChapters filtering on search-index.js (backward compatible)
//   2. keyword-candidate ranking in keyword-search.js
// Run: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" tests/keyword-candidates-smoke.mjs
import assert from 'node:assert/strict'
import {
  buildIndex, findApproximatePassages, findOccurrences, findTermPositions,
} from '../lib/host/search-index.js'
import {
  KEYWORD_LIMITS, KEYWORD_SCORE_WEIGHTS, findKeywordCandidates,
} from '../lib/host/keyword-search.js'
import { normalizeText } from '../lib/host/util.js'

let checks = 0
const ok = (condition, message) => {
  checks += 1
  assert.ok(condition, message)
}
const eq = (actual, expected, message) => {
  checks += 1
  assert.deepEqual(actual, expected, message)
}

// Punctuation filler: normalizeText strips it, so it only shifts original offsets.
const gap = (count) => '·'.repeat(count)
const makeIndex = (texts) => buildIndex(texts.map((text, index) => ({
  file: `chapters/${String(index + 1).padStart(4, '0')}.txt`,
  title: `第${index + 1}章`,
  text,
})))

// ── 1. search-index.js: optional allowedChapters filter ─────────────────────
{
  const texts = [
    '哈利·波特与哈利波特，还有哈利。',
    '哈利在钟楼听见钟声。',
    '钟楼下的哈利。',
  ]
  const index = makeIndex(texts)

  // Legacy behavior: the two/three-argument calls see the whole book.
  const allHarry = findOccurrences(index, ['哈利'])
  eq(allHarry.length, 5, 'unfiltered findOccurrences finds every occurrence')
  eq(findOccurrences(index, ['哈利'], null), allHarry, 'allowedChapters=null is the old behavior')
  eq(findOccurrences(index, ['哈利'], new Set([0, 1, 2])), allHarry, 'a set covering every chapter equals no filter')

  // findOccurrences: only allowed chapters, original reading order preserved.
  eq(findOccurrences(index, ['哈利'], new Set([2])), allHarry.filter((o) => o.chapterIndex === 2))
  eq(
    findOccurrences(index, ['哈利'], new Set([0, 2])),
    allHarry.filter((o) => o.chapterIndex === 0 || o.chapterIndex === 2),
    'filtering keeps reading order of the remaining occurrences',
  )
  eq(findOccurrences(index, ['哈利'], new Set()), [], 'an empty allow-list yields nothing')
  eq(findOccurrences(index, ['哈利'], new Set([99])), [], 'unknown chapter indexes yield nothing')

  const allBoth = findOccurrences(index, ['哈利', '钟楼'])
  eq(allBoth.length, 7)
  eq(
    findOccurrences(index, ['哈利', '钟楼'], new Set([1])),
    allBoth.filter((o) => o.chapterIndex === 1),
    'multi-term occurrences are filtered chapter-wise',
  )
  eq(
    findOccurrences(index, ['哈利', '钟楼'], [1]),
    allBoth.filter((o) => o.chapterIndex === 1),
    'an array allow-list is accepted for convenience',
  )
  // Alias de-duplication inside one mention is unchanged by filtering.
  eq(findOccurrences(index, ['哈利', '哈利'], new Set([2])).length, 1)

  // Legacy small-index assertions from host-smoke (unchanged behavior).
  const smallIndex = buildIndex([{ file: 'chapters/0001.txt', title: null, text: '哈利·波特与哈利波特，还有哈利。' }])
  eq(findOccurrences(smallIndex, ['哈利波特']).length, 2)
  eq(findOccurrences(smallIndex, ['哈利波特', '哈利']).length, 3, 'overlapping aliases at one mention still collapse')
  eq(findOccurrences(smallIndex, ['哈利波特'], new Set([0])).length, 2)
  eq(findOccurrences(smallIndex, ['哈利波特'], new Set([1])).length, 0)
}

// findTermPositions: skipped postings must not consume `cap`.
{
  const index = makeIndex([
    '哈利'.repeat(30), // 30 occurrences in a disallowed early chapter
    '哈利在钟楼。哈利走了。哈利回来了。', // 3 occurrences in the allowed chapter
    '又见哈利。',
  ])
  const unfiltered = findTermPositions(index, '哈利', 3)
  eq(unfiltered.length, 3)
  ok(unfiltered.every((hit) => hit.chapterIndex === 0), 'without a filter the cap is spent in chapter 0')

  const allowedOne = new Set([1])
  const filtered = findTermPositions(index, '哈利', 3, Infinity, allowedOne)
  eq(filtered.length, 3, 'cap is still filled after skipping disallowed chapters')
  ok(filtered.every((hit) => hit.chapterIndex === 1))
  eq(
    filtered,
    findTermPositions(index, '哈利', Infinity, Infinity).filter((hit) => hit.chapterIndex === 1).slice(0, 3),
    'filtered positions match the unfiltered positions of the allowed chapter',
  )

  // allowedChapters and maxChapterExclusive intersect; the progress ceiling wins.
  eq(findTermPositions(index, '哈利', 3, 2, new Set([2])), [], 'maxChapterExclusive still excludes later chapters')
  eq(findTermPositions(index, '哈利', 3, Infinity, new Set([0, 2])).map((hit) => hit.chapterIndex), [0, 0, 0])
  eq(findTermPositions(index, '哈利', 3, Infinity, new Set()), [])
  eq(findTermPositions(index, '哈利', 3, Infinity, null), unfiltered, 'explicit null keeps the old call shape')
  eq(findTermPositions(index, '不存在', 3, Infinity, allowedOne), [])
}

// findApproximatePassages: filter reaches every anchor lookup and every cluster.
{
  const longQuote = '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头。'
  const rawQuery = '清晨的雾还没散，……哈利·波特提着一只旧皮箱走下码头。'
  const normalizedQuery = normalizeText(rawQuery)
  ok(normalizedQuery.length >= 12)
  const index = makeIndex([
    '清晨的雾还没散，码头上没有人。',
    `清晨的雾还没散，${longQuote.slice(9)}码头上没有人。`,
    longQuote,
  ])

  const before = findApproximatePassages(index, rawQuery, normalizedQuery)
  eq([...new Set(before.map((hit) => hit.chapterIndex))].sort(), [0, 1, 2])
  const legacyFourArgs = findApproximatePassages(index, rawQuery, normalizedQuery, 1)
  eq(legacyFourArgs.map((hit) => hit.chapterIndex), [0], 'the old four-argument call still limits by maxChapterExclusive')

  const onlyOne = findApproximatePassages(index, rawQuery, normalizedQuery, Infinity, new Set([1]))
  ok(onlyOne.length >= 1)
  ok(onlyOne.every((hit) => hit.chapterIndex === 1), 'approximate hits only come from allowed chapters')
  ok(onlyOne[0].coverage >= 80, `strong passage still matches inside the allowed chapter (coverage ${onlyOne[0].coverage})`)
  ok(before.some((hit) => hit.chapterIndex === 1 && hit.start === onlyOne[0].start && hit.end === onlyOne[0].end))

  const onlyZeroTwo = findApproximatePassages(index, rawQuery, normalizedQuery, Infinity, new Set([0, 2]))
  eq([...new Set(onlyZeroTwo.map((hit) => hit.chapterIndex))].sort(), [0, 2], 'clusters come only from allowed chapters')
  eq(findApproximatePassages(index, rawQuery, normalizedQuery, Infinity, new Set()), [])
  eq(findApproximatePassages(index, rawQuery, normalizedQuery, 2, new Set([2])), [], 'progress ceiling still applies')
  eq(findApproximatePassages(index, rawQuery, normalizedQuery, Infinity, new Set([1])), onlyOne)
}

// ── 2. keyword-search.js: ranking basics ────────────────────────────────────
{
  // 哈利 and 钟楼 far apart in chapter 0 (non-overlapping windows), together in chapter 1.
  const texts = [
    '哈利沿着长街走去。' + gap(900) + '钟楼在远处。',
    '那天夜里，哈利听见钟楼传来钟声。',
  ]
  const index = makeIndex(texts)
  const res = findKeywordCandidates(index, ['哈利', '钟楼'])
  eq(res.keywords, ['哈利', '钟楼'])
  eq(res.total, 3)
  eq(res.hits.length, 3)
  const [best, firstAlone, secondAlone] = res.hits

  // 多词同段优先: the window holding both keywords outranks single-keyword windows.
  eq(best.chapterIndex, 1)
  eq(best.matchedKeywords, ['哈利', '钟楼'])
  eq(best.missingKeywords, [])
  eq(best.score, 100)
  eq(best.coverage, 100)
  eq(best.term, '哈利')
  eq(best.start, 5)
  eq(best.end, 7)
  eq(texts[1].slice(best.start, best.end), '哈利', 'anchor start/end is the original keyword span, not the window')
  eq(best.windowStart, 0)
  eq(best.windowEnd, texts[1].length)
  ok(best.windowStart <= best.start && best.end <= best.windowEnd)
  eq(best.previewRadius, KEYWORD_LIMITS.previewRadius)
  ok(best.previewRadius >= KEYWORD_LIMITS.windowAfterChars, 'preview radius covers the scoring window')

  eq(firstAlone.chapterIndex, 0)
  eq(secondAlone.chapterIndex, 0)
  ok(firstAlone.start < secondAlone.start)
  eq(firstAlone.matchedKeywords, ['哈利'])
  eq(firstAlone.missingKeywords, ['钟楼'])
  eq(firstAlone.score, 50, 'equal weights: matching one of two keywords scores half coverage')
  eq(firstAlone.coverage, 50)
  eq(secondAlone.term, '钟楼')
  eq(secondAlone.matchedKeywords, ['钟楼'])
  eq(secondAlone.missingKeywords, ['哈利'])
  eq(secondAlone.score, 50)
  ok(firstAlone.score < best.score && secondAlone.score < best.score, 'multi-keyword passage beats single-keyword passages')
  ok(best.score > firstAlone.score && best.score > secondAlone.score)
  ok(firstAlone.windowStart <= firstAlone.start && firstAlone.end <= firstAlone.windowEnd)
  ok(secondAlone.windowStart <= secondAlone.start && secondAlone.end <= secondAlone.windowEnd)
  ok(firstAlone.windowEnd <= secondAlone.windowStart, 'same-chapter candidates do not overlap')
  ok(firstAlone.windowStart === 0 && firstAlone.windowEnd === firstAlone.end + KEYWORD_LIMITS.windowAfterChars)
  ok(secondAlone.windowStart === secondAlone.start - KEYWORD_LIMITS.windowBeforeChars)

  for (const hit of res.hits) {
    eq(typeof hit.chapterIndex, 'number')
    ok(Number.isInteger(hit.start) && Number.isInteger(hit.end) && hit.start < hit.end)
    ok(texts[hit.chapterIndex].slice(hit.start, hit.end) === hit.term, 'anchor range slices the original text exactly')
    ok(Array.isArray(hit.matchedKeywords) && Array.isArray(hit.missingKeywords))
    eq(hit.matchedKeywords.length + hit.missingKeywords.length, 2)
    ok(hit.coverage >= 0 && hit.coverage <= 100 && Number.isInteger(hit.coverage))
    ok(hit.score >= 0 && hit.score <= 100)
    ok(Number.isInteger(hit.windowStart) && Number.isInteger(hit.windowEnd))
    ok(hit.windowStart >= 0 && hit.windowEnd <= texts[hit.chapterIndex].length)
  }
  ok(KEYWORD_SCORE_WEIGHTS.weightedCoverage > KEYWORD_SCORE_WEIGHTS.distinctCoverage, 'weighted coverage is the primary score term')

  // No match is an empty result, not an error.
  const none = findKeywordCandidates(index, ['不存在的名字'])
  eq(none.hits, [])
  eq(none.total, 0)
  eq(none.keywords, ['不存在的名字'])
  ok(Array.isArray(none.notes) && none.notes.length > 0)
}

// ── 3. Rare keywords weigh more; repeated occurrences do not inflate ─────────
{
  const index = makeIndex([
    '他他他他他他', // 6 occurrences of the common keyword inside one window
    '钟楼在雾里。', // 1 occurrence of the rare keyword, alone
    '他走了。', // 1 occurrence of the common keyword, alone
  ])
  const res = findKeywordCandidates(index, ['他', '钟楼'])
  eq(res.total, 3)
  const rare = res.hits.find((hit) => hit.chapterIndex === 1)
  const crowded = res.hits.find((hit) => hit.chapterIndex === 0)
  const single = res.hits.find((hit) => hit.chapterIndex === 2)
  ok(rare && crowded && single)
  eq(rare.matchedKeywords, ['钟楼'])
  eq(rare.missingKeywords, ['他'])
  eq(crowded.matchedKeywords, ['他'])
  eq(crowded.missingKeywords, ['钟楼'])
  eq(crowded.matchedKeywords.length, 1, 'six occurrences of 他 count as one matched keyword')
  ok(rare.score > crowded.score, `rare keyword window outranks common-only window (${rare.score} > ${crowded.score})`)
  ok(rare.coverage > crowded.coverage, `rare keyword weighted coverage is higher (${rare.coverage}% > ${crowded.coverage}%)`)
  eq(rare.coverage, 69)
  eq(rare.score, 66.44)
  eq(crowded.score, single.score, 'repeating the same keyword in a window does not raise its score')
  eq(crowded.coverage, single.coverage)
  eq(crowded.score, 33.56)
  ok(crowded.score < 50, 'common-only window stays below the equal-weight half-coverage mark')
  eq(res.hits[0].chapterIndex, 1, 'the rare-keyword candidate is ranked first')
}

// ── 4. Duplicate keywords / missing keywords lower the score ─────────────────
{
  const index = makeIndex([
    '钟楼里传来钟声。', // both keywords
    '钟楼立在雾港。', // only 钟楼
    '远处传来钟声。', // only 钟声
  ])
  const res = findKeywordCandidates(index, ['钟楼', '钟声'])
  eq(res.total, 3)
  eq(res.hits.length, 3)
  const bothHit = res.hits[0]
  eq(bothHit.chapterIndex, 0)
  eq(bothHit.matchedKeywords, ['钟楼', '钟声'])
  eq(bothHit.missingKeywords, [])
  eq(bothHit.score, 100)
  eq(bothHit.coverage, 100)

  // 丢词降权: a window missing one keyword gets half coverage / score and lists what is missing.
  for (const hit of res.hits.slice(1)) {
    eq(hit.score, 50)
    eq(hit.coverage, 50)
    eq(hit.matchedKeywords.length, 1)
    eq(hit.missingKeywords.length, 1)
    ok(hit.score < bothHit.score)
  }
  eq(res.hits.find((hit) => hit.chapterIndex === 1).matchedKeywords, ['钟楼'])
  eq(res.hits.find((hit) => hit.chapterIndex === 1).missingKeywords, ['钟声'])
  eq(res.hits.find((hit) => hit.chapterIndex === 2).matchedKeywords, ['钟声'])
  eq(res.hits.find((hit) => hit.chapterIndex === 2).missingKeywords, ['钟楼'])

  // 重复词降权: duplicated input keywords are removed before weighting, so they cannot
  // double-count 钟楼 or lift the single-keyword candidate.
  const dup = findKeywordCandidates(index, ['钟楼', '钟楼', '钟声'])
  eq(dup.keywords, ['钟楼', '钟声'])
  eq(dup.hits, res.hits, 'duplicate input yields identical candidates and scores')
  eq(dup.total, res.total)
  ok(dup.notes.some((note) => note.includes('重复关键词')))
  eq(dup.hits.find((hit) => hit.chapterIndex === 1).coverage, 50)
  ok(dup.hits.find((hit) => hit.chapterIndex === 1).coverage < 100, 'a duplicated keyword never fills in a missing one')
}

// ── 5. allowedChapters: never cross the allow-list or a chapter boundary ─────
{
  const index = makeIndex([
    '雾港的钟楼立在街角。',
    '哈利在钟楼旁听见钟声。',
    '哈利回到雾港，钟楼已经熄灭。',
  ])
  const all = findKeywordCandidates(index, ['哈利', '钟楼'])
  eq(all.total, 3)
  eq([...new Set(all.hits.map((hit) => hit.chapterIndex))].sort(), [0, 1, 2])

  const allow12 = findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: new Set([1, 2]) })
  eq(allow12.total, 2)
  ok(allow12.hits.every((hit) => hit.chapterIndex === 1 || hit.chapterIndex === 2), 'no candidate leaks from chapter 0')
  eq(allow12.hits.map((hit) => hit.chapterIndex), [1, 2])

  const only1 = findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: new Set([1]) })
  eq(only1.total, 1)
  eq(only1.hits.length, 1)
  eq(only1.hits[0].chapterIndex, 1)
  eq(only1.hits[0].matchedKeywords, ['哈利', '钟楼'])
  eq(only1.hits[0].coverage, 100)
  eq(findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: [1] }).hits, only1.hits, 'array allow-list works')

  const only0 = findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: new Set([0]) })
  eq(only0.total, 1)
  eq(only0.hits[0].chapterIndex, 0)
  eq(only0.hits[0].matchedKeywords, ['钟楼'])
  eq(only0.hits[0].missingKeywords, ['哈利'])
  ok(only0.hits[0].coverage < 100, 'a keyword absent from the allowed scope stays missing')
  eq(only0.hits[0].score, 40.38)

  const emptyScope = findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: new Set() })
  eq(emptyScope.hits, [])
  eq(emptyScope.total, 0)
  eq(emptyScope.keywords, ['哈利', '钟楼'])
  ok(Array.isArray(emptyScope.notes))
  const outOfRange = findKeywordCandidates(index, ['哈利', '钟楼'], { allowedChapters: new Set([99]) })
  eq(outOfRange.hits, [])
  eq(outOfRange.total, 0)

  // A scoring window is clamped to its own chapter: keywords at the end of one
  // chapter and the start of the next never match each other.
  const boundary = makeIndex([gap(50) + '钟楼', '哈利' + gap(50)])
  const cross = findKeywordCandidates(boundary, ['钟楼', '哈利'], { allowedChapters: new Set([0, 1]) })
  eq(cross.total, 2)
  eq(cross.hits.length, 2)
  for (const hit of cross.hits) {
    eq(hit.matchedKeywords.length, 1, 'a window never pulls in a keyword from another chapter')
    eq(hit.missingKeywords.length, 1)
    eq(hit.windowStart, 0)
    eq(hit.windowEnd, 52, 'windowEnd is clamped to the chapter length')
    ok(hit.windowEnd <= 52)
  }
  eq(cross.hits.find((hit) => hit.chapterIndex === 0).matchedKeywords, ['钟楼'])
  eq(cross.hits.find((hit) => hit.chapterIndex === 1).matchedKeywords, ['哈利'])
  eq(cross.hits.find((hit) => hit.chapterIndex === 0).missingKeywords, ['哈利'])
  eq(cross.hits.find((hit) => hit.chapterIndex === 1).missingKeywords, ['钟楼'])
}

// ── 6. Overlap suppression + several non-adjacent candidates per chapter ─────
{
  // 哈利 at 0..2, 钟楼 at 400..402. The 哈利 window (0..403) sees both keywords;
  // the 钟楼 window (140..403) sees only itself. Their windows overlap, so only
  // the higher-scoring candidate survives.
  const overlapText = '哈利' + gap(398) + '钟楼。'
  eq(overlapText.length, 403)
  eq(overlapText.indexOf('钟楼'), 400)
  const overlapIndex = makeIndex([overlapText])
  const overlap = findKeywordCandidates(overlapIndex, ['哈利', '钟楼'])
  eq(overlap.total, 1, 'overlapping seed windows collapse into one candidate')
  eq(overlap.hits.length, 1)
  const kept = overlap.hits[0]
  eq(kept.chapterIndex, 0)
  eq(kept.term, '哈利')
  eq(kept.start, 0)
  eq(kept.end, 2)
  eq(kept.matchedKeywords, ['哈利', '钟楼'])
  eq(kept.missingKeywords, [])
  eq(kept.score, 100)
  eq(kept.coverage, 100)
  eq(kept.windowEnd, 403)

  // Same chapter, two occurrences farther apart than the window width: both kept.
  const spreadText = '钟楼' + gap(1000) + '钟楼'
  eq(spreadText.length, 1004)
  eq(spreadText.lastIndexOf('钟楼'), 1002)
  const spreadIndex = makeIndex([spreadText, '钟楼里传来钟声。'])
  const spread = findKeywordCandidates(spreadIndex, ['钟楼'])
  eq(spread.total, 3)
  eq(spread.hits.length, 3)
  const sameChapter = spread.hits.filter((hit) => hit.chapterIndex === 0)
  eq(sameChapter.length, 2, 'one chapter can contribute several non-adjacent candidates')
  eq(sameChapter.map((hit) => hit.start), [0, 1002])
  ok(sameChapter[0].windowEnd <= sameChapter[1].windowStart, 'kept windows in one chapter do not overlap')
  eq(sameChapter[0].windowEnd, 422)
  eq(sameChapter[1].windowStart, 742)
  ok(spread.hits.every((hit) => hit.score === 100 && hit.coverage === 100))

  // Two keywords next to each other: many seeds, one region, one candidate.
  const together = findKeywordCandidates(spreadIndex, ['钟楼', '钟声'])
  eq(together.total, 3)
  eq(together.hits[0].chapterIndex, 1)
  eq(together.hits[0].matchedKeywords, ['钟楼', '钟声'])
  eq(together.hits[0].score, 100)
  eq(together.hits.slice(1).map((hit) => hit.chapterIndex), [0, 0])
  ok(together.hits.slice(1).every((hit) => hit.matchedKeywords.join() === '钟楼' && hit.missingKeywords.join() === '钟声'))
}

// ── 7. limit / total ────────────────────────────────────────────────────────
{
  const index = makeIndex(Array.from({ length: 10 }, (_, i) => `第${i}夜，钟楼里传来钟声。`))
  const defaults = findKeywordCandidates(index, ['钟楼', '钟声'])
  eq(defaults.total, 10, 'total counts de-duplicated candidates before the limit slice')
  eq(defaults.hits.length, 8, 'default limit is 8')
  eq(defaults.hits.map((hit) => hit.chapterIndex), [0, 1, 2, 3, 4, 5, 6, 7])

  const three = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: 3 })
  eq(three.total, 10)
  eq(three.hits.length, 3)
  eq(three.hits.map((hit) => hit.chapterIndex), [0, 1, 2])
  eq(three.hits[0].score, 100)

  const all = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: 50 })
  eq(all.total, 10)
  eq(all.hits.length, 10)

  const zero = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: 0 })
  eq(zero.hits, [])
  eq(zero.total, 10, 'limit 0 still reports the pre-slice total')
  const negative = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: -3 })
  eq(negative.hits, [])
  eq(negative.total, 10)
  const huge = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: 500 })
  eq(huge.hits.length, 10)
  eq(huge.total, 10)
  const bogus = findKeywordCandidates(index, ['钟楼', '钟声'], { limit: Number.NaN })
  eq(bogus.hits.length, 8, 'a non-numeric limit falls back to the default')
}

// ── 8. Empty / odd input and long keywords ───────────────────────────────────
{
  const index = makeIndex(['钟楼里传来钟声。'])

  // 空词: empty input returns an empty result rather than throwing.
  for (const raw of [[], undefined, null, '   ', '', ['', '   ', '……']]) {
    const res = findKeywordCandidates(index, raw)
    eq(res.hits, [])
    eq(res.total, 0)
    eq(res.keywords, [])
    ok(Array.isArray(res.notes))
  }
  eq(findKeywordCandidates(index, '钟楼').total, 1, 'a single string is accepted like a one-item array')

  // Empty entries beside real keywords are ignored; the original display is kept.
  let res = findKeywordCandidates(index, ['', ' 钟楼 ', '……'])
  eq(res.keywords, ['钟楼'])
  eq(res.hits.length, 1)
  eq(res.hits[0].term, '钟楼')
  ok(res.notes.some((note) => note.includes('空关键词')))

  res = findKeywordCandidates(index, [null, 42, {}, '钟楼'])
  eq(res.keywords, ['钟楼'])
  eq(res.hits.length, 1)

  // Duplicates are compared after normalizeText: full-width spacing / inner spaces fold.
  res = findKeywordCandidates(index, ['钟楼', ' 钟楼 ', '钟　楼'])
  eq(res.keywords, ['钟楼'])
  eq(res.hits.length, 1)
  ok(res.notes.some((note) => note.includes('重复关键词')))
  eq(res.hits[0].term, '钟楼', 'first original spelling survives de-duplication')

  // A keyword that occurs nowhere simply stays in missingKeywords; no throw.
  res = findKeywordCandidates(index, ['钟楼', '不存在的词'])
  eq(res.total, 1)
  eq(res.keywords, ['钟楼', '不存在的词'])
  eq(res.hits[0].matchedKeywords, ['钟楼'])
  eq(res.hits[0].missingKeywords, ['不存在的词'])
  eq(res.hits[0].score, 40.38)
  eq(res.hits[0].coverage, 39)

  // 1..8 keywords: eight works, nine unique keywords is a typed AppError.
  const eight = ['钟楼', '甲', '乙', '丙', '丁', '戊', '己', '庚']
  res = findKeywordCandidates(index, eight)
  eq(res.keywords, eight)
  eq(res.total, 1)
  eq(res.hits[0].matchedKeywords, ['钟楼'])
  eq(res.hits[0].missingKeywords, eight.slice(1))
  assert.throws(
    () => findKeywordCandidates(index, [...eight, '辛']),
    (error) => error.name === 'AppError' && error.code === 'KEYWORDS_TOO_MANY',
    'more than eight unique keywords is rejected with AppError KEYWORDS_TOO_MANY',
  )
  ok(!findKeywordCandidates(index, ['钟楼', '钟楼', '钟楼', '钟楼', '钟楼', '钟楼', '钟楼', '钟楼', '钟楼']).notes
    .some((note) => note.includes('最多')), 'duplicates do not count toward the eight-keyword limit')

  // 长词: a phrase much longer than the anchor window still becomes a candidate and
  // the scoring window always includes the whole anchor.
  const longPhrase = '钟楼铜钟午夜敲响雾港风声穿过长街灯火渐暗回廊里传来旧日约定'.repeat(4)
  eq(longPhrase.length, 116)
  const longText = '开头。' + longPhrase + '结尾。'
  const longIndex = makeIndex([longText, '钟楼在别处。'])
  const longRes = findKeywordCandidates(longIndex, [longPhrase])
  eq(longRes.total, 1)
  eq(longRes.hits.length, 1)
  const longHit = longRes.hits[0]
  eq(longHit.chapterIndex, 0)
  eq(longHit.start, 3)
  eq(longHit.end, 3 + 116)
  eq(longText.slice(longHit.start, longHit.end), longPhrase)
  eq(longHit.score, 100)
  eq(longHit.coverage, 100)
  ok(longHit.windowStart <= longHit.start && longHit.end <= longHit.windowEnd, 'window includes the long keyword itself')
  eq(longHit.windowStart, 0)
  eq(longHit.windowEnd, longText.length)

  // Punctuation inside a long keyword is normalized away; the anchor span still
  // covers the exact original phrase.
  const punctuated = longPhrase.slice(0, 20) + '，' + longPhrase.slice(20)
  const punctRes = findKeywordCandidates(longIndex, [punctuated])
  eq(punctRes.total, 1)
  eq(longText.slice(punctRes.hits[0].start, punctRes.hits[0].end), longPhrase)
  eq(punctRes.hits[0].term, punctuated, 'display keeps the original punctuation')
  eq(normalizeText(punctuated), normalizeText(longPhrase))

  // Length bound: 400 normalized characters is allowed (no hit here), 401 throws.
  const atLimit = findKeywordCandidates(index, ['长'.repeat(400)])
  eq(atLimit.hits, [])
  eq(atLimit.total, 0)
  assert.throws(
    () => findKeywordCandidates(index, ['长'.repeat(401)]),
    (error) => error.name === 'AppError' && error.code === 'KEYWORD_TOO_LONG',
    'a keyword over the length bound is rejected with AppError KEYWORD_TOO_LONG',
  )
}

// ── 9. Very frequent keywords are capped per keyword and say so in notes ────
{
  const capped = KEYWORD_LIMITS.occurrenceCapPerKeyword
  const index = makeIndex(['哈利'.repeat(capped + 100)]) // capped + 100 occurrences of 哈利
  const res = findKeywordCandidates(index, ['哈利'])
  ok(res.notes.some((note) => note.includes(`${capped}`)), 'notes explain the per-keyword truncation')
  ok(res.total > 0)
  eq(res.hits.length, Math.min(res.total, KEYWORD_LIMITS.defaultLimit))
  ok(res.hits.every((hit) => hit.score === 100 && hit.coverage === 100))
  ok(res.hits.every((hit, i) => i === 0 || res.hits[i - 1].windowEnd <= hit.windowStart), 'kept windows still do not overlap')
  ok(res.hits.every((hit) => hit.start < capped * 2), 'only the earliest capped occurrences are used as seeds')
  // A second keyword under the cap is unaffected; the note names only 哈利.
  const withSecond = findKeywordCandidates(index, ['哈利', '钟楼'])
  eq(withSecond.notes.filter((note) => note.includes('出现超过')).length, 1)
  ok(withSecond.notes.some((note) => note.includes('哈利') && !note.includes('钟楼')))
  eq(withSecond.keywords, ['哈利', '钟楼'])
}

console.log('keyword candidates smoke tests passed:', {
  checks,
  limits: {
    maxKeywords: KEYWORD_LIMITS.maxKeywords,
    occurrenceCapPerKeyword: KEYWORD_LIMITS.occurrenceCapPerKeyword,
    windowBeforeChars: KEYWORD_LIMITS.windowBeforeChars,
    windowAfterChars: KEYWORD_LIMITS.windowAfterChars,
  },
})
