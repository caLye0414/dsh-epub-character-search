/**
 * Human chapter coordinates for an extracted EPUB.
 *
 * Pure helpers only: no file system, no network, no model calls. Input is the
 * `chapters` array stored in a book's chapters.json (reading order, each entry
 * carries at least title / charCount / index or number); output is always a
 * plain, JSON-serialisable object.
 *
 * Two numbers must never be mixed up:
 *   - directory unit number (chapterNumber): 1-based position in the extracted
 *     chapter list — the old `chapterNumber` / `progressChapter` semantics;
 *   - printed chapter number (printedNumber): the number printed in the unit
 *     title, e.g. the titles `1` and `第一章 启程` both carry printed number 1,
 *     while `译后记`, `第一部` and empty titles carry none.
 */

/** Maximum number of candidate units returned by resolveChapterHint. */
export const MAX_HINT_CANDIDATES = 30
/** Maximum characters of a title kept in display labels before the ellipsis. */
export const MAX_DISPLAY_TITLE_CHARS = 48

/* -------------------------------------------------------------------------- */
/* Chinese numerals                                                            */
/* -------------------------------------------------------------------------- */

const CHINESE_DIGITS = new Map(Object.entries({
  零: 0, 〇: 0,
  一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
  壹: 1, 贰: 2, 貳: 2, 叁: 3, 參: 3, 肆: 4, 伍: 5, 陆: 6, 陸: 6, 柒: 7, 捌: 8, 玖: 9,
}))
const CHINESE_SMALL_UNITS = new Map(Object.entries({ 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 }))
const CHINESE_UNIT_RANKS = new Map(Object.entries({ 十: 1, 拾: 1, 百: 2, 佰: 2, 千: 3, 仟: 3 }))
const CHINESE_BIG_UNITS = new Map(Object.entries({ 万: 10000, 萬: 10000 }))
const CHINESE_NUMERAL_CHARS = '零〇一二两兩三四五六七八九十百千万萬壹贰貳叁參肆伍陆陸柒捌玖拾佰仟'
const CHINESE_NUMERAL_CLASS = `[${CHINESE_NUMERAL_CHARS}]`
/** Arabic digits or a run of Chinese numeral characters (after NFKC). */
const NUMBER_TOKEN = `(?:\\d+|${CHINESE_NUMERAL_CLASS}+)`
/** Unit characters accepted directly after 第… (部/卷 are volume words, not chapters). */
const CHAPTER_UNIT_CHARS = '章|回|节|節|話|话'

/** Whether a normalized string consists only of Chinese numeral characters. */
function isPureChineseNumeral(text) {
  return typeof text === 'string' && text.length > 0 && new RegExp(`^${CHINESE_NUMERAL_CLASS}+$`, 'u').test(text)
}

/**
 * Parse a Chinese numeral into a non-negative integer, or return null.
 *
 * Supports the standard unit notation up to thousands and beyond through 万:
 * 一 → 1, 十 → 10, 十一 → 11, 二十三 → 23, 一百零三 → 103, 两百 → 200,
 * 一千 → 1000, 一千零一 → 1001, 两千零二十 → 2020. Financial forms
 * (壹贰叁… 拾佰仟), 两/兩, 〇/零, a leading 第 and plain Arabic digits
 * ("23") are accepted too. Invalid or ambiguous runs (二三, 十十, 百) → null.
 *
 * @param {string} text
 * @returns {number|null}
 */
export function parseChineseNumber(text) {
  if (typeof text === 'number') return Number.isSafeInteger(text) && text >= 0 ? text : null
  if (typeof text !== 'string') return null
  let s = text.normalize('NFKC').trim()
  if (s.startsWith('第')) s = s.slice(1).trim()
  if (!s) return null
  if (/^\d+$/.test(s)) {
    const value = Number(s)
    return Number.isSafeInteger(value) ? value : null
  }
  if (s === '零' || s === '〇') return 0
  if (!isPureChineseNumeral(s)) return null

  let total = 0 // completed 万 sections
  let section = 0 // value accumulated below 10000
  let digit = 0
  let hasDigit = false
  let lastRank = Infinity // last small unit used in this section (千 3 > 百 2 > 十 1)
  let sawAny = false
  for (const ch of s) {
    if (CHINESE_DIGITS.has(ch)) {
      const value = CHINESE_DIGITS.get(ch)
      if (value === 0) {
        // 零 / 〇 only marks a gap between higher and lower places.
        if (!sawAny || hasDigit) return null
        continue
      }
      if (hasDigit) return null
      digit = value
      hasDigit = true
      sawAny = true
      continue
    }
    if (CHINESE_SMALL_UNITS.has(ch)) {
      const unit = CHINESE_SMALL_UNITS.get(ch)
      const rank = CHINESE_UNIT_RANKS.get(ch)
      if (!(rank < lastRank)) return null
      if (!hasDigit) {
        // Only 十/拾 may omit the leading 一 (十 = 10, 十一 = 11, 一百十 = 110).
        if (unit !== 10) return null
        digit = 1
      }
      section += digit * unit
      digit = 0
      hasDigit = false
      lastRank = rank
      sawAny = true
      continue
    }
    if (CHINESE_BIG_UNITS.has(ch)) {
      if (hasDigit) {
        section += digit
        digit = 0
        hasDigit = false
      }
      if (section === 0) return null
      const contribution = section * CHINESE_BIG_UNITS.get(ch)
      if (!Number.isSafeInteger(total + contribution)) return null
      total += contribution
      section = 0
      lastRank = Infinity
      continue
    }
    return null
  }
  if (hasDigit) section += digit
  const value = total + section
  return Number.isSafeInteger(value) ? value : null
}

/** Parse an Arabic or Chinese number token; null when it is not a valid numeral. */
function parseNumberToken(token) {
  if (typeof token !== 'string') return null
  const s = token.normalize('NFKC').trim()
  if (!s) return null
  if (/^\d+$/.test(s)) {
    const value = Number(s)
    return Number.isSafeInteger(value) ? value : null
  }
  return parseChineseNumber(s)
}

/* -------------------------------------------------------------------------- */
/* Printed chapter markers in titles                                           */
/* -------------------------------------------------------------------------- */

/**
 * Recognise the printed chapter marker of a title.
 * @param {unknown} title
 * @returns {{ printedNumber: number, printedLabel: string, form: 'pure'|'marker'|'english'|'numbered' }|null}
 */
function parsePrintedTitle(title) {
  if (typeof title !== 'string') return null
  const cleaned = title.replace(/\s+/gu, ' ').trim()
  if (!cleaned) return null
  const s = cleaned.normalize('NFKC').trim()
  if (!s) return null

  // 1. Pure number title: `1`, `23`, `二十三`, `两百`.
  if (/^\d+$/.test(s)) {
    const value = Number(s)
    if (!Number.isSafeInteger(value)) return null
    return { printedNumber: value, printedLabel: `第${value}章`, form: 'pure' }
  }
  if (isPureChineseNumeral(s)) {
    const value = parseChineseNumber(s)
    if (value === null) return null
    return { printedNumber: value, printedLabel: `第${value}章`, form: 'pure' }
  }

  // 2. `第一章 启程` / `第三回 …` / `第12话 …` (also without a space after the marker).
  let match = s.match(new RegExp(`^第\\s*(${NUMBER_TOKEN})\\s*(${CHAPTER_UNIT_CHARS})(.*)$`, 'u'))
  if (match) {
    const value = parseNumberToken(match[1])
    if (value !== null) {
      return { printedNumber: value, printedLabel: `第${match[1].trim()}${match[2]}`, form: 'marker' }
    }
  }

  // 3. `Chapter 12`, `Ch. 12`, `Ch.12: …` (title text may follow a separator).
  match = s.match(/^(chapter|chap\.?|ch\.?)\s*(\d+)(?=$|[\s:：.．,，、\-—–_)）])(.*)$/i)
  if (match) {
    const value = Number(match[2])
    if (!Number.isSafeInteger(value)) return null
    const prefix = /^chapter$/i.test(match[1]) ? 'Chapter' : (/^chap/i.test(match[1]) ? 'Chap.' : 'Ch.')
    return { printedNumber: value, printedLabel: `${prefix} ${match[2]}`, form: 'english' }
  }

  // 4. `12、标题`, `12）标题`, `12：标题`, `12-标题` (explicit list separators).
  match = s.match(/^(\d+)\s*[、。:：)）\-—–·]\s*(\S.*)?$/)
  if (match) {
    const value = Number(match[1])
    if (Number.isSafeInteger(value)) return { printedNumber: value, printedLabel: `第${value}章`, form: 'numbered' }
  }
  // `12. 标题` — the dot form rejects a decimal tail like `3.14`.
  match = s.match(/^(\d+)\s*\.\s*(?!\d)(\S.*)?$/)
  if (match) {
    const value = Number(match[1])
    if (Number.isSafeInteger(value)) return { printedNumber: value, printedLabel: `第${value}章`, form: 'numbered' }
  }
  // `12 标题` — whitespace separated, title must not start with a digit.
  match = s.match(/^(\d+)\s+([^\d\s].*)$/)
  if (match) {
    const value = Number(match[1])
    if (Number.isSafeInteger(value)) return { printedNumber: value, printedLabel: `第${value}章`, form: 'numbered' }
  }
  // `三、标题`, `二十三. 标题` — Chinese numeral followed by an explicit separator.
  match = s.match(new RegExp(`^(${CHINESE_NUMERAL_CLASS}+)\\s*[、.。:：)）\\-—–·]\\s*(\\S.*)?$`, 'u'))
  if (match) {
    const value = parseChineseNumber(match[1])
    if (value !== null) return { printedNumber: value, printedLabel: `第${value}章`, form: 'numbered' }
  }
  return null
}

/* -------------------------------------------------------------------------- */
/* Display labels                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Human display title for one unit title (used after `目录单元 N · `).
 *
 *   '1'                 → '第1章'            (pure number, Arabic or Chinese)
 *   '第一章 启程'        → '第一章 启程'       (title already carries a marker)
 *   'Chapter 3: …'      → 'Chapter 3: …'
 *   '译后记'             → '「译后记」'        (ordinary title)
 *   '' / null / '   '   → '无标题'
 *
 * Titles longer than 48 characters are shortened to their first 48 characters
 * plus '…' — only here, never in outline.chapters[i].title.
 *
 * @param {unknown} title
 * @returns {string}
 */
export function displayTitleForTitle(title) {
  const raw = title === null || title === undefined ? '' : String(title)
  const cleaned = raw.replace(/\s+/gu, ' ').trim()
  if (!cleaned) return '无标题'
  const parsed = parsePrintedTitle(cleaned)
  const chars = Array.from(cleaned)
  const truncated = chars.length > MAX_DISPLAY_TITLE_CHARS
  const shortened = truncated ? `${chars.slice(0, MAX_DISPLAY_TITLE_CHARS).join('')}…` : cleaned
  if (parsed && parsed.form === 'pure') return parsed.printedLabel
  if (parsed) return shortened
  if (truncated) return shortened
  return `「${cleaned}」`
}

/* -------------------------------------------------------------------------- */
/* Outline                                                                     */
/* -------------------------------------------------------------------------- */

/** Non-negative integer char count; missing / invalid values become 0. */
function normalizeCharCount(value) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.trunc(n)
}

/**
 * Build the chapter outline from a chapters.json `chapters` array.
 * @param {unknown} chapters
 * @returns {{
 *   totalChapters: number,
 *   totalChars: number,
 *   chapters: Array<{
 *     index: number,
 *     chapterNumber: number,
 *     title: string|null,
 *     charCount: number,
 *     globalStart: number,
 *     printedNumber: number|null,
 *     printedLabel: string|null,
 *     chapterLabel: string,
 *   }>,
 * }}
 */
export function buildChapterOutline(chapters) {
  const list = Array.isArray(chapters) ? chapters : []
  const out = []
  let totalChars = 0
  for (let position = 0; position < list.length; position += 1) {
    const item = list[position] && typeof list[position] === 'object' ? list[position] : {}
    let index
    if (Number.isInteger(item.index) && item.index >= 0) index = item.index
    else if (Number.isInteger(item.number) && item.number >= 1) index = item.number - 1
    else index = position
    const chapterNumber = index + 1
    const rawTitle = typeof item.title === 'string' ? item.title : ''
    // Keep the original title text intact (long titles included); blank → null.
    const title = rawTitle.trim().length > 0 ? rawTitle : null
    const charCount = normalizeCharCount(item.charCount)
    const globalStart = totalChars
    totalChars += charCount
    const parsed = parsePrintedTitle(rawTitle)
    out.push({
      index,
      chapterNumber,
      title,
      charCount,
      globalStart,
      printedNumber: parsed ? parsed.printedNumber : null,
      printedLabel: parsed ? parsed.printedLabel : null,
      chapterLabel: `目录单元 ${chapterNumber} · ${displayTitleForTitle(rawTitle)}`,
    })
  }
  return { totalChapters: out.length, totalChars, chapters: out }
}

/* -------------------------------------------------------------------------- */
/* Hint resolution                                                             */
/* -------------------------------------------------------------------------- */

/** Lowercased letters+digits only, for punctuation/whitespace/case-insensitive title matching. */
function normalizeForMatch(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

/** Candidate projection exposed by resolveChapterHint. */
function toCandidate(entry) {
  return {
    index: entry.index,
    chapterNumber: entry.chapterNumber,
    title: entry.title,
    charCount: entry.charCount,
    printedNumber: entry.printedNumber,
    printedLabel: entry.printedLabel,
    chapterLabel: entry.chapterLabel,
  }
}

/** `目录单元 9`, `单元 9`, `#9`, `#9 目录单元`, or a copied chapterLabel `目录单元 9 · 第1章`. */
const UNIT_HINT_RE = new RegExp(
  `^(?:(?:目录单元|单元)\\s*#?\\s*(${NUMBER_TOKEN})|#\\s*(${NUMBER_TOKEN})(?:\\s*(?:目录单元|单元))?)(?:\\s*[·•・:：\\-—–|｜,，].*|\\s+.+)?$`,
  'u',
)

/** A bare chapter marker naming only a printed number: 第3章 / 第三回 / Chapter 3 / Ch. 3. */
function parseBareMarkerNumber(s) {
  let match = s.match(new RegExp(`^第\\s*(${NUMBER_TOKEN})\\s*(?:${CHAPTER_UNIT_CHARS})[。．.！!？?]*$`, 'u'))
  if (match) return parseNumberToken(match[1])
  match = s.match(/^(chapter|chap\.?|ch\.?)\s*(\d+)[.。]?$/i)
  if (match) {
    const value = Number(match[2])
    return Number.isSafeInteger(value) ? value : null
  }
  return null
}

/**
 * A chapter marker that is followed by an optional topic suffix, such as
 * `第17章 雾港` / `第三回 启程` / `Chapter 5 - Homecoming` / `17. 启程`.
 * Returns the printed number only; the suffix is deliberately not required to
 * match any title because printed numbers are what select all candidate units.
 */
function parseLeadingMarkerNumber(s) {
  let match = s.match(new RegExp(`^第\\s*(${NUMBER_TOKEN})\\s*(?:${CHAPTER_UNIT_CHARS})`, 'u'))
  if (match) return parseNumberToken(match[1])
  match = s.match(/^(?:chapter|chap\.?|ch\.?)\s*(\d+)(?!\d)/i)
  if (match) return Number(match[1])
  match = s.match(/^(\d+)\s*[.、:：)）]\s*\S/u)
  if (match) return Number(match[1])
  return null
}

/** Volume qualifiers such as 第一部 / 第一卷 / 卷一 / 上卷. They never carry a printed chapter number. */
const VOLUME_QUALIFIER_RE = new RegExp(
  `^(?:第\\s*${NUMBER_TOKEN}\\s*[部卷册辑编]|卷\\s*${NUMBER_TOKEN}|[上中下]\\s*[部卷册篇])`,
  'u',
)
const VOLUME_SEPARATOR_RE = /^[\s·•・.。、,，:：;；\-—–_/|｜的]+/u

/** Strip leading volume qualifiers; returns { qualifiers, rest } or null when none were found. */
function stripVolumeQualifiers(s) {
  const qualifiers = []
  let rest = s
  for (;;) {
    const match = rest.match(VOLUME_QUALIFIER_RE)
    if (!match) break
    qualifiers.push(match[0].replace(/\s+/g, ''))
    rest = rest.slice(match[0].length).replace(VOLUME_SEPARATOR_RE, '')
    if (!rest) break
  }
  return qualifiers.length > 0 ? { qualifiers, rest } : null
}

/**
 * Resolve a human chapter hint against an outline built by buildChapterOutline.
 *
 * Accepted hints:
 *   - integer → directory unit number (1-based);
 *   - `目录单元 9` / `单元 9` / `#9` / `#9 目录单元` / a copied `目录单元 9 · …` label → unit;
 *   - `3`, `三`, `第3章`, `第三回`, `Chapter 3`, `Ch. 3` → every unit with printedNumber 3;
 *   - `第一部 第3章` → same printed-number candidates, with a note that the volume
 *     qualifier was ignored (there is no volume→unit mapping data, so no guessing);
 *   - a title (exact after normalization, else substring for hints of length ≥ 2);
 *     a hint that is only a volume title (`第一部`) resolves by exact title.
 *
 * @param {ReturnType<typeof buildChapterOutline>} outline
 * @param {unknown} hint
 * @returns {{
 *   hint: unknown,
 *   status: 'matched'|'ambiguous'|'none',
 *   kind: 'unit'|'printed-number'|'title'|'none',
 *   candidates: Array<ReturnType<typeof toCandidate>>,
 *   totalCandidates: number,
 *   note: string|null,
 * }}
 */
export function resolveChapterHint(outline, hint) {
  const chapters = Array.isArray(outline?.chapters) ? outline.chapters : []
  const notes = []

  const finish = (kind, matches) => {
    const unique = []
    const seen = new Set()
    for (const entry of matches) {
      if (!entry || typeof entry !== 'object' || seen.has(entry.index)) continue
      seen.add(entry.index)
      unique.push(entry)
    }
    const totalCandidates = unique.length
    const status = totalCandidates === 0 ? 'none' : totalCandidates === 1 ? 'matched' : 'ambiguous'
    if (totalCandidates > MAX_HINT_CANDIDATES) {
      notes.push(`候选项共 ${totalCandidates} 个，仅列出前 ${MAX_HINT_CANDIDATES} 个。`)
    }
    return {
      hint,
      status,
      kind: totalCandidates === 0 ? 'none' : kind,
      candidates: unique.slice(0, MAX_HINT_CANDIDATES).map(toCandidate),
      totalCandidates,
      note: notes.length > 0 ? notes.join('；') : null,
    }
  }

  const byUnit = (unit) => {
    if (!Number.isInteger(unit) || unit < 1) return finish('none', [])
    const entry = chapters.find((chapter) => chapter && chapter.chapterNumber === unit)
    if (!entry) return finish('none', [])
    return finish('unit', [entry])
  }
  const byPrinted = (printedNumber) => {
    if (!Number.isInteger(printedNumber) || printedNumber < 0) return finish('none', [])
    return finish('printed-number', chapters.filter((chapter) => chapter && chapter.printedNumber === printedNumber))
  }

  // 1. Integer → directory unit number (1-based).
  if (typeof hint === 'number') {
    return Number.isInteger(hint) ? byUnit(hint) : finish('none', [])
  }
  if (typeof hint !== 'string') return finish('none', [])
  const trimmed = hint.trim()
  if (!trimmed) return finish('none', [])
  const s = trimmed.normalize('NFKC').replace(/\s+/g, ' ').trim()
  if (!s) return finish('none', [])

  // 2. Explicit unit forms: 目录单元 9 / 单元 9 / #9 / #9 目录单元 / copied chapterLabel.
  const unitMatch = s.match(UNIT_HINT_RE)
  if (unitMatch) {
    const unit = parseNumberToken(unitMatch[1] ?? unitMatch[2] ?? '')
    return unit === null ? finish('none', []) : byUnit(unit)
  }

  // 3. Pure numbers are printed chapter numbers, never directory units.
  if (/^\d+$/.test(s) || isPureChineseNumeral(s)) {
    const value = /^\d+$/.test(s) ? Number(s) : parseChineseNumber(s)
    if (value === null || !Number.isSafeInteger(value)) return finish('none', [])
    return byPrinted(value)
  }

  // 4. Bare chapter markers: 第3章 / 第三回 / Chapter 3 / Ch. 3.
  const barePrinted = parseBareMarkerNumber(s)
  if (barePrinted !== null) return byPrinted(barePrinted)

  // 5. Volume-qualified markers: 第一部 第3章 / 卷一·第2章 / 第二部 3.
  //    Without a volume→unit mapping the qualifier cannot filter anything; never guess.
  const volume = stripVolumeQualifiers(s)
  if (volume && volume.rest) {
    let value = parseBareMarkerNumber(volume.rest)
    if (value === null) value = parseLeadingMarkerNumber(volume.rest)
    if (value === null && (/^\d+$/.test(volume.rest) || isPureChineseNumeral(volume.rest))) {
      value = /^\d+$/.test(volume.rest) ? Number(volume.rest) : parseChineseNumber(volume.rest)
    }
    if (value !== null && Number.isSafeInteger(value) && value >= 0) {
      const labels = volume.qualifiers.map((qualifier) => `「${qualifier}」`).join('、')
      notes.push(
        `已忽略部卷限定${labels}：书中没有部卷归属映射，无法确定它包含哪些目录单元；已按印刷章节号 ${value} 在全书中查找候选。`,
      )
      return byPrinted(value)
    }
  }

  // 6. Title: normalized exact equality first, then substring (hint length ≥ 2).
  const normalizedHint = normalizeForMatch(s)
  if (normalizedHint) {
    const exact = []
    const partial = []
    const hintLength = Array.from(normalizedHint).length
    for (const chapter of chapters) {
      if (!chapter) continue
      const normalizedTitle = normalizeForMatch(typeof chapter.title === 'string' ? chapter.title : '')
      if (!normalizedTitle) continue
      if (normalizedTitle === normalizedHint) exact.push(chapter)
      else if (hintLength >= 2 && normalizedTitle.includes(normalizedHint)) partial.push(chapter)
    }
    if (exact.length > 0) return finish('title', exact)
    // A marker with a topic suffix (第17章 雾港) still identifies a printed
    // chapter number when no exact title matched it.
    const leadingPrinted = parseLeadingMarkerNumber(s)
    if (leadingPrinted !== null && Number.isSafeInteger(leadingPrinted)) return byPrinted(leadingPrinted)
    if (partial.length > 0) return finish('title', partial)
  }

  return finish('none', [])
}
