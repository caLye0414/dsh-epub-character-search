/**
 * Rebuildable local character index. The index is derived only from chapter
 * text: a normalized copy with original-offset maps, plus positional postings
 * keyed by the first normalized code point. Queries never call a model and
 * never scan other books.
 */
import {
  AppError, buildNormalized, collapseWhitespace, normalizeText, packOffsets, unpackOffsets,
} from './util.js'

export const INDEX_SCHEMA = 1
export const INDEX_FORMAT = 'epub-character-search-index-v1'
export const HIT_LIMIT = 10
export const PREVIEW_RADIUS = 50

/**
 * Normalize the optional chapter allow-list used by the locator helpers.
 * `null`/`undefined` means "no filtering"; a `Set<number>` (or any set-like
 * object exposing `.has`) is used as-is; an array is converted to a Set for
 * convenience. Anything else is a programming error rather than bad book
 * data, so a TypeError is thrown.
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
 * Build the serializable index for chapters in reading order.
 * @param {Array<{ file: string, title: string|null, text: string }>} chapters
 */
export function buildIndex(chapters) {
  const indexChapters = []
  const postings = {}
  let totalNormalized = 0
  let totalChars = 0

  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex += 1) {
    const chapter = chapters[chapterIndex]
    const normalized = buildNormalized(chapter.text)
    for (let pos = 0; pos < normalized.text.length;) {
      const cp = String.fromCodePoint(normalized.text.codePointAt(pos))
      if (!Object.prototype.hasOwnProperty.call(postings, cp)) postings[cp] = []
      postings[cp].push(chapterIndex, pos)
      pos += cp.length
    }
    totalNormalized += normalized.text.length
    totalChars += chapter.text.length
    indexChapters.push({
      file: chapter.file,
      title: chapter.title ?? null,
      length: chapter.text.length,
      normalized: normalized.text,
      starts: packOffsets(normalized.starts),
      ends: packOffsets(normalized.ends),
    })
  }

  return {
    schema: INDEX_SCHEMA,
    format: INDEX_FORMAT,
    builtAt: new Date().toISOString(),
    chapters: indexChapters,
    postings,
    stats: {
      chapters: indexChapters.length,
      chars: totalChars,
      normalizedChars: totalNormalized,
      terms: Object.keys(postings).length,
    },
  }
}

/** Check the outer shape before using an index file. */
export function assertIndexShape(index) {
  if (!index || typeof index !== 'object'
    || index.schema !== INDEX_SCHEMA
    || index.format !== INDEX_FORMAT
    || !Array.isArray(index.chapters)
    || !index.postings || typeof index.postings !== 'object') {
    throw new AppError('INDEX_CORRUPT', '本地索引格式无法识别，请点击“重建索引”。', 409)
  }
}

/**
 * Locate every occurrence of the supplied normalized terms in the local index,
 * returning non-overlapping occurrences in reading order. Longer terms win
 * when several aliases describe the same mention.
 * @param {object} index parsed index file
 * @param {string[]} normalizedTerms
 * @param {Set<number>|number[]|null} [allowedChapters] optional zero-based
 *   directory-unit allow-list; occurrences outside it are ignored. `null`
 *   keeps the historical full-book behavior.
 */
export function findOccurrences(index, normalizedTerms, allowedChapters = null) {
  assertIndexShape(index)
  const allowed = normalizeAllowedChapters(allowedChapters)
  const terms = [...new Set(normalizedTerms.filter((term) => typeof term === 'string' && term.length > 0))]
  const candidates = []
  for (const term of terms) {
    const first = String.fromCodePoint(term.codePointAt(0))
    if (!Object.prototype.hasOwnProperty.call(index.postings, first)) continue
    const positions = index.postings[first]
    if (!Array.isArray(positions)) throw new AppError('INDEX_CORRUPT', '本地索引的倒排表损坏，请点击“重建索引”。', 409)
    for (let i = 0; i + 1 < positions.length; i += 2) {
      const chapterIndex = positions[i]
      const pos = positions[i + 1]
      if (allowed !== null && !allowed.has(chapterIndex)) continue
      const chapter = index.chapters[chapterIndex]
      if (!chapter || typeof chapter.normalized !== 'string') continue
      if (pos < 0 || pos >= chapter.normalized.length) continue
      if (!chapter.normalized.startsWith(term, pos)) continue
      candidates.push({ chapterIndex, pos, term })
    }
  }
  candidates.sort((a, b) => a.chapterIndex - b.chapterIndex || a.pos - b.pos || b.term.length - a.term.length)

  const maps = new Map()
  const getMaps = (chapterIndex) => {
    if (maps.has(chapterIndex)) return maps.get(chapterIndex)
    const chapter = index.chapters[chapterIndex]
    let mapsValue
    try {
      mapsValue = { starts: unpackOffsets(chapter.starts), ends: unpackOffsets(chapter.ends) }
    } catch {
      throw new AppError('INDEX_CORRUPT', '本地索引的位置映射损坏，请点击“重建索引”。', 409)
    }
    if (mapsValue.starts.length !== chapter.normalized.length || mapsValue.ends.length !== chapter.normalized.length) {
      throw new AppError('INDEX_CORRUPT', '本地索引的位置映射长度不符，请点击“重建索引”。', 409)
    }
    maps.set(chapterIndex, mapsValue)
    return mapsValue
  }

  const accepted = []
  let lastChapterIndex = -1
  let lastEnd = -1
  for (const candidate of candidates) {
    const mapsValue = getMaps(candidate.chapterIndex)
    const lastNormalizedIndex = candidate.pos + candidate.term.length - 1
    const start = mapsValue.starts[candidate.pos]
    const end = mapsValue.ends[lastNormalizedIndex]
    if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) {
      throw new AppError('INDEX_CORRUPT', '本地索引的位置映射无效，请点击“重建索引”。', 409)
    }
    if (candidate.chapterIndex === lastChapterIndex && start < lastEnd) continue
    accepted.push({ chapterIndex: candidate.chapterIndex, start, end, term: candidate.term })
    lastChapterIndex = candidate.chapterIndex
    lastEnd = end
  }
  return accepted
}

/**
 * Find every occurrence of one normalized term as normalized positions.
 * Used by the approximate passage locator, which aligns several sentence
 * anchors instead of requiring the whole quotation to be byte-identical.
 * @param {object} index
 * @param {string} term normalized text
 * @param {number} cap stop after this many positions in reading order
 * @param {number} [maxChapterExclusive] progress ceiling (zero-based exclusive)
 * @param {Set<number>|number[]|null} [allowedChapters] optional zero-based
 *   directory-unit allow-list. Postings outside it are skipped *without*
 *   consuming `cap`, so earlier irrelevant chapters cannot starve later ones.
 */
export function findTermPositions(index, term, cap = Infinity, maxChapterExclusive = Infinity, allowedChapters = null) {
  assertIndexShape(index)
  const allowed = normalizeAllowedChapters(allowedChapters)
  if (typeof term !== 'string' || term.length === 0 || cap <= 0) return []
  const first = String.fromCodePoint(term.codePointAt(0))
  if (!Object.prototype.hasOwnProperty.call(index.postings, first)) return []
  const positions = index.postings[first]
  if (!Array.isArray(positions)) throw new AppError('INDEX_CORRUPT', '本地索引的倒排表损坏，请点击“重建索引”。', 409)
  const found = []
  for (let i = 0; i + 1 < positions.length && found.length < cap; i += 2) {
    const chapterIndex = positions[i]
    const pos = positions[i + 1]
    if (chapterIndex >= maxChapterExclusive) break
    if (allowed !== null && !allowed.has(chapterIndex)) continue
    const chapter = index.chapters[chapterIndex]
    if (!chapter || typeof chapter.normalized !== 'string') continue
    if (pos < 0 || pos + term.length > chapter.normalized.length) continue
    if (!chapter.normalized.startsWith(term, pos)) continue
    found.push({ chapterIndex, pos, term })
  }
  return found
}

/** Pick a sentence-window anchor, falling back to windows of the normalized query. */
function passageAnchors(rawQuery, normalizedQuery) {
  const pieces = String(rawQuery).split(/[^\p{L}\p{N}]+/u).map((piece) => normalizeText(piece)).filter(Boolean)
  const anchors = []
  if (pieces.join('') !== normalizedQuery) {
    if (normalizedQuery.length < 4) return []
    if (normalizedQuery.length <= 48) return [{ text: normalizedQuery, qStart: 0 }]
    const window = 24
    const step = 16
    for (let i = 0; i + window <= normalizedQuery.length; i += step) {
      anchors.push({ text: normalizedQuery.slice(i, i + window), qStart: i })
    }
    const tail = normalizedQuery.length - window
    if (!anchors.some((item) => item.qStart === tail)) anchors.push({ text: normalizedQuery.slice(tail), qStart: tail })
  } else {
    let offset = 0
    for (const piece of pieces) {
      if (piece.length >= 4 && piece.length <= 40) {
        anchors.push({ text: piece, qStart: offset })
      } else if (piece.length > 40) {
        const window = 24
        const step = 16
        for (let i = 0; i + window <= piece.length; i += step) {
          anchors.push({ text: piece.slice(i, i + window), qStart: offset + i })
        }
        const tail = piece.length - window
        if (!anchors.some((item) => item.qStart === offset + tail)) {
          anchors.push({ text: piece.slice(tail), qStart: offset + tail })
        }
      }
      offset += piece.length
    }
    if (anchors.length === 0 && normalizedQuery.length >= 4) anchors.push({ text: normalizedQuery, qStart: 0 })
  }
  const seen = new Set()
  const unique = []
  for (const anchor of anchors.sort((a, b) => b.text.length - a.text.length || a.qStart - b.qStart)) {
    const key = `${anchor.qStart}:${anchor.text}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(anchor)
    if (unique.length >= 32) break
  }
  return unique
}

/** Nearest position in a sorted array, or null outside the tolerance. */
function nearestPosition(sorted, target, tolerance) {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (sorted[mid] < target) low = mid + 1
    else high = mid
  }
  let best = null
  let bestDistance = tolerance + 1
  for (const index of [low - 1, low]) {
    if (index < 0 || index >= sorted.length) continue
    const distance = Math.abs(sorted[index] - target)
    if (distance <= tolerance && distance < bestDistance) {
      best = sorted[index]
      bestDistance = distance
    }
  }
  return best
}

/** Translate one normalized span back to original chapter offsets. */
function originalSpan(maps, pos, length) {
  const first = pos
  const last = pos + length - 1
  if (first < 0 || last < 0 || first >= maps.starts.length || last >= maps.ends.length) return null
  const start = maps.starts[first]
  const end = maps.ends[last]
  if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) return null
  return { start, end }
}

/**
 * Locate a longer quotation even when punctuation, ellipses, a missing middle
 * or a few copied characters differ. Pure function over the local index: no
 * model is called and no chapter file is read here.
 * @param {object} index
 * @param {string} rawQuery original user text
 * @param {string} normalizedQuery normalizeText(rawQuery)
 * @param {number} [maxChapterExclusive] progress ceiling (zero-based exclusive)
 * @param {Set<number>|number[]|null} [allowedChapters] optional zero-based
 *   directory-unit allow-list, forwarded to every anchor lookup so candidate
 *   clusters, merges and ranking only ever come from allowed chapters.
 * @returns {Array<{chapterIndex:number,start:number,end:number,term:string,approximate:true,coverage:number,score:number}>}
 */
export function findApproximatePassages(index, rawQuery, normalizedQuery, maxChapterExclusive = Infinity, allowedChapters = null) {
  assertIndexShape(index)
  const allowed = normalizeAllowedChapters(allowedChapters)
  if (typeof normalizedQuery !== 'string' || normalizedQuery.length < 12) return []
  const anchors = passageAnchors(rawQuery, normalizedQuery)
  if (anchors.length === 0) return []
  const queryLength = normalizedQuery.length

  const anchorHits = []
  for (const anchor of anchors) {
    const all = findTermPositions(index, anchor.text, 161, maxChapterExclusive, allowed)
    if (all.length === 0) continue
    // Very common short anchors produce noise and cost work without adding
    // evidence; longer sentence windows are the useful signal here.
    if (all.length > 160 && anchor.text.length < 16) continue
    const positions = all.length > 160 ? all.slice(0, 160) : all
    const byChapter = new Map()
    for (const hit of positions) {
      const list = byChapter.get(hit.chapterIndex)
      if (list) list.push(hit.pos)
      else byChapter.set(hit.chapterIndex, [hit.pos])
    }
    anchorHits.push({ anchor, text: anchor.text, byChapter })
  }
  if (anchorHits.length === 0) return []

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

  const clusters = new Map()
  const minimumCovered = Math.min(normalizedQuery.length, 6)
  for (const seed of anchorHits) {
    for (const [chapterIndex, positions] of seed.byChapter) {
      for (const seedPos of positions) {
        const expectedStart = seedPos - seed.anchor.qStart
        const intervals = []
        for (const other of anchorHits) {
          const sorted = other.byChapter.get(chapterIndex)
          if (!sorted) continue
          const tolerance = Math.max(5, Math.round(other.text.length * 0.18))
          const pos = nearestPosition(sorted, expectedStart + other.anchor.qStart, tolerance)
          if (pos === null) continue
          intervals.push({ a: other.anchor.qStart, b: other.anchor.qStart + other.text.length, pos, text: other.text })
        }
        if (intervals.length === 0) continue
        intervals.sort((a, b) => a.a - b.a || a.b - b.b)
        let covered = 0
        let currentA = -1
        let currentB = -1
        for (const interval of intervals) {
          if (interval.a > currentB) {
            if (currentB > currentA) covered += currentB - currentA
            currentA = interval.a
            currentB = interval.b
          } else if (interval.b > currentB) {
            currentB = interval.b
          }
        }
        if (currentB > currentA) covered += currentB - currentA
        if (covered < minimumCovered) continue
        const qStart = intervals[0].a
        const qEnd = intervals[intervals.length - 1].b
        const maps = mapsFor(chapterIndex)
        let originalStart = Infinity
        let originalEnd = -1
        for (const interval of intervals) {
          const span = originalSpan(maps, interval.pos, interval.text.length)
          if (!span) continue
          if (span.start < originalStart) originalStart = span.start
          if (span.end > originalEnd) originalEnd = span.end
        }
        if (!Number.isFinite(originalStart) || originalEnd <= originalStart) continue
        const score = Math.min(covered, normalizedQuery.length)
        const key = `${chapterIndex}:${Math.round(originalStart / 6)}:${Math.round(originalEnd / 6)}`
        const existing = clusters.get(key)
        if (existing && existing.score >= score) continue
        clusters.set(key, {
          chapterIndex, start: originalStart, end: originalEnd, term: rawQuery.trim(),
          approximate: true, coverage: Math.round((score / queryLength) * 100), score, qStart, qEnd,
        })
      }
    }
  }

  // A copied quotation may use an ellipsis or skip a middle paragraph. Such
  // pieces cluster separately, because their book positions are farther apart
  // than their positions in the query. Merge ordered nearby pieces so the hit
  // spans the whole located passage instead of only one side of the ellipsis.
  const merged = [...clusters.values()].map((item) => ({ ...item }))
    .sort((a, b) => a.chapterIndex - b.chapterIndex || a.start - b.start)
  let didMerge = true
  while (didMerge) {
    didMerge = false
    for (let i = 0; i < merged.length; i += 1) {
      for (let j = i + 1; j < merged.length; j += 1) {
        const first = merged[i]
        const second = merged[j]
        if (first.chapterIndex !== second.chapterIndex) continue
        const queryGap = second.qStart - first.qEnd
        const bookGap = second.start - first.end
        const maxQueryGap = Math.max(24, Math.round(queryLength * 0.2))
        const maxBookGap = Math.max(320, queryLength * 3)
        if (queryGap < -4 || queryGap > maxQueryGap) continue
        if (bookGap < -12 || bookGap > maxBookGap) continue
        first.end = Math.max(first.end, second.end)
        first.qStart = Math.min(first.qStart, second.qStart)
        first.qEnd = Math.max(first.qEnd, second.qEnd)
        first.score = Math.min(queryLength, first.score + second.score)
        first.coverage = Math.round((first.score / queryLength) * 100)
        merged.splice(j, 1)
        didMerge = true
        j -= 1
      }
    }
  }

  const ranked = merged.sort((a, b) => b.score - a.score || a.chapterIndex - b.chapterIndex || a.start - b.start)
  const accepted = []
  for (const candidate of ranked) {
    const overlaps = accepted.some((item) => item.chapterIndex === candidate.chapterIndex
      && candidate.start < item.end && item.start < candidate.end)
    if (overlaps) continue
    accepted.push(candidate)
    if (accepted.length >= 50) break
  }
  return accepted
}

/** Whether an offset splits a UTF-16 surrogate pair. */
function isLowSurrogate(code) {
  return code >= 0xdc00 && code <= 0xdfff
}

/** Build the ~50-character context around one original-text occurrence. */
export function buildPreview(text, start, end, radius = PREVIEW_RADIUS) {
  let beforeStart = Math.max(0, start - radius)
  if (beforeStart > 0 && isLowSurrogate(text.charCodeAt(beforeStart))) beforeStart -= 1
  let afterEnd = Math.min(text.length, end + radius)
  if (afterEnd < text.length && isLowSurrogate(text.charCodeAt(afterEnd))) afterEnd += 1
  return {
    before: collapseWhitespace(text.slice(beforeStart, start)),
    match: collapseWhitespace(text.slice(start, end)),
    after: collapseWhitespace(text.slice(end, afterEnd)),
    beforeTruncated: beforeStart > 0,
    afterTruncated: afterEnd < text.length,
  }
}

/** Compute the global reading-order character offset of each chapter. */
export function chapterStartOffsets(index) {
  const starts = []
  let offset = 0
  for (const chapter of index.chapters) {
    starts.push(offset)
    offset += Number(chapter.length) || 0
  }
  return starts
}
