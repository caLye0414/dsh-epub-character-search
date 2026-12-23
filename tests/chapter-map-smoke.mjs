// Module A — chapter coordinate mapping (lib/host/chapter-map.js).
// Pure-function checks over a fully synthetic manifest: duplicated numeric
// titles, empty titles, volume headings, afterword and notes. No external
// files, personal library, or real book content are read.
import assert from 'node:assert/strict'
import {
  MAX_DISPLAY_TITLE_CHARS,
  MAX_HINT_CANDIDATES,
  buildChapterOutline,
  displayTitleForTitle,
  parseChineseNumber,
  resolveChapterHint,
} from '../lib/host/chapter-map.js'

const clone = (value) => JSON.parse(JSON.stringify(value))
const pick = ({ index, chapterNumber, title, charCount, printedNumber, printedLabel, chapterLabel }) => ({
  index, chapterNumber, title, charCount, printedNumber, printedLabel, chapterLabel,
})
const unitsOf = (resolution) => resolution.candidates.map((candidate) => candidate.chapterNumber)
const CANDIDATE_KEYS = ['chapterLabel', 'chapterNumber', 'charCount', 'index', 'printedLabel', 'printedNumber', 'title']
const OUTLINE_KEYS = ['chapterLabel', 'chapterNumber', 'charCount', 'globalStart', 'index', 'printedLabel', 'printedNumber', 'title']

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                    */
/* -------------------------------------------------------------------------- */

// A synthetic 100-unit book covering duplicated numeric titles across
// sections, empty titles, volume markers, 译后记, 注释 and front/back matter.
const EMPTY_UNITS = [7, 8, 70, 83]
function makeComplexChapters() {
  const titles = new Array(100).fill(null)
  const set = (unit, title) => { titles[unit - 1] = title }
  set(1, '版权信息'); set(2, '总目录'); set(3, '版权信息'); set(4, '目录')
  set(5, '雾港来客，钟楼守望人'); set(6, '每个清晨都有一场雾')
  for (let n = 1; n <= 61; n += 1) set(8 + n, String(n)) // units 9–69 → '1'–'61'
  set(71, '注释'); set(72, '版权信息'); set(73, '目录'); set(74, '引言')
  set(75, '第一部'); set(76, '第二部'); set(77, '第三部'); set(78, '译后记')
  set(79, '注释'); set(80, '版权信息'); set(81, '目录'); set(82, '写在灯塔重新点亮之前')
  set(84, '1') // second `1`: a later section repeats printed number 1
  for (let n = 2; n <= 15; n += 1) set(83 + n, String(n)) // units 85–98 → '2'–'15'
  set(99, '第二部 雪原')
  set(100, '第一部 港口新城')
  const special = { 7: 10, 9: 3919, 75: 43210, 78: 1502, 84: 5271, 99: 2400, 100: 3100 }
  return titles.map((title, index) => ({ index, title, charCount: special[index + 1] ?? 100 + index + 1 }))
}

const SMALL_TITLES = [
  '序章 雨夜', // 1
  '第一章 启程', // 2
  '第二章 迷雾', // 3
  '第二回 重逢', // 4
  '第3章 归途', // 5
  'Chapter 4: The Escape', // 6
  'Ch. 5 - Homecoming', // 7
  '6、暗流', // 8
  '7. 黎明', // 9
  '二十三', // 10
  '第三话 约定', // 11
  '第二十三回 大结局', // 12
  'Prologue: The Beginning', // 13
  '目录', // 14
]

/* -------------------------------------------------------------------------- */
/* 1. parseChineseNumber                                                       */
/* -------------------------------------------------------------------------- */

const chineseCases = [
  ['一', 1], ['二', 2], ['两', 2], ['三', 3], ['九', 9],
  ['十', 10], ['十一', 11], ['二十', 20], ['二十三', 23], ['三十九', 39],
  ['一百', 100], ['一百零三', 103], ['一百一十', 110], ['一百一十一', 111], ['一百十', 110],
  ['两百', 200], ['二百零五', 205], ['三千', 3000], ['四千五百六十七', 4567],
  ['一千', 1000], ['一千零一', 1001], ['一千零一十', 1010], ['一千二百三十四', 1234],
  ['两千零二十', 2020], ['一万', 10000], ['一万零三', 10003], ['十二万三千', 123000],
  ['零', 0], ['〇', 0], ['壹佰贰拾叁', 123], ['第 二十三 ', 23],
  ['０２３', 23], ['23', 23],
]
for (const [text, expected] of chineseCases) {
  assert.equal(parseChineseNumber(text), expected, `parseChineseNumber(${JSON.stringify(text)})`)
}
for (const bad of ['', '   ', 'abc', '百', '千', '十十', '二三', '一百百', '零三', '三零', '一百千', '第二十三abc', '2十', '第', '万']) {
  assert.equal(parseChineseNumber(bad), null, `parseChineseNumber(${JSON.stringify(bad)}) should be null`)
}
assert.equal(parseChineseNumber(null), null)
assert.equal(parseChineseNumber(undefined), null)
assert.equal(parseChineseNumber(23), 23)

/* -------------------------------------------------------------------------- */
/* 2. displayTitleForTitle                                                     */
/* -------------------------------------------------------------------------- */

const displayCases = [
  ['1', '第1章'],
  ['01', '第1章'],
  ['23', '第23章'],
  ['二十三', '第23章'],
  ['两百', '第200章'],
  ['第一章 启程', '第一章 启程'],
  ['第三回 重逢', '第三回 重逢'],
  ['Chapter 3: The Escape', 'Chapter 3: The Escape'],
  ['Ch. 5 - Homecoming', 'Ch. 5 - Homecoming'],
  ['3、启程', '3、启程'],
  ['译后记', '「译后记」'],
  ['第一部', '「第一部」'],
  ['第一部 港口新城', '「第一部 港口新城」'],
  ['  译后记  ', '「译后记」'],
  ['写在灯塔重新点亮之前', '「写在灯塔重新点亮之前」'],
  ['', '无标题'],
  ['   ', '无标题'],
  ['\n\t', '无标题'],
  [null, '无标题'],
  [undefined, '无标题'],
  ['  第一部   港口  ', '「第一部 港口」'],
]
for (const [title, expected] of displayCases) {
  assert.equal(displayTitleForTitle(title), expected, `displayTitleForTitle(${JSON.stringify(title)})`)
}

// Long titles: first 48 characters (code points) + ellipsis, only in display labels.
assert.equal(MAX_DISPLAY_TITLE_CHARS, 48)
const fortyEight = '潮'.repeat(48)
const fortyNine = '潮'.repeat(49)
assert.equal(displayTitleForTitle(fortyEight), `「${fortyEight}」`, 'exactly 48 chars is not truncated')
assert.equal(displayTitleForTitle(fortyNine), `${fortyEight}…`)
assert.equal(Array.from(displayTitleForTitle(fortyNine)).length, 49)
const longOrdinary = '雾港少年与失踪的灯塔守望人'.repeat(5) // 65 chars
assert.ok(Array.from(longOrdinary).length > 48)
assert.equal(displayTitleForTitle(longOrdinary), `${Array.from(longOrdinary).slice(0, 48).join('')}…`)
assert.ok(displayTitleForTitle(longOrdinary).endsWith('…'))
assert.ok(!displayTitleForTitle(longOrdinary).includes(longOrdinary))
const longEmoji = '🌙'.repeat(50)
assert.equal(displayTitleForTitle(longEmoji), `${'🌙'.repeat(48)}…`, 'truncation counts code points, not UTF-16 units')
const longMarker = `第一章 ${'潮'.repeat(60)}`
const longMarkerDisplay = displayTitleForTitle(longMarker)
assert.ok(longMarkerDisplay.startsWith('第一章 潮'))
assert.ok(longMarkerDisplay.endsWith('…'))
assert.equal(Array.from(longMarkerDisplay).length, 49)
const longEnglish = `Chapter 7: ${'A'.repeat(60)}`
assert.ok(displayTitleForTitle(longEnglish).startsWith('Chapter 7: A'))
assert.ok(displayTitleForTitle(longEnglish).endsWith('…'))
assert.equal(Array.from(displayTitleForTitle(longEnglish)).length, 49)

/* -------------------------------------------------------------------------- */
/* 3. buildChapterOutline on the synthetic complex manifest                    */
/* -------------------------------------------------------------------------- */

const complexInput = makeComplexChapters()
const complexInputBefore = clone(complexInput)
const startOfUnit = (outline, unit) => outline.chapters.slice(0, unit - 1).reduce((sum, chapter) => sum + chapter.charCount, 0)
const complexOutline = buildChapterOutline(complexInput)
assert.deepEqual(complexInput, complexInputBefore, 'buildChapterOutline must not mutate its input')
assert.deepEqual(Object.keys(complexOutline).sort(), ['chapters', 'totalChapters', 'totalChars'])
assert.equal(complexOutline.totalChapters, 100)
assert.equal(complexOutline.chapters.length, 100)

// Cumulative global offsets and total characters.
let expectedOffset = 0
for (const chapter of complexOutline.chapters) {
  assert.equal(chapter.globalStart, expectedOffset, `globalStart of unit ${chapter.chapterNumber}`)
  assert.deepEqual(Object.keys(chapter).sort(), OUTLINE_KEYS)
  assert.equal(chapter.charCount, complexInput[chapter.index].charCount)
  assert.equal(chapter.chapterNumber, chapter.index + 1)
  expectedOffset += chapter.charCount
}
assert.equal(complexOutline.totalChars, expectedOffset)

// Specific units called out by the contract.
assert.deepEqual(complexOutline.chapters[8], {
  index: 8,
  chapterNumber: 9,
  title: '1',
  charCount: 3919,
  globalStart: 101 + 102 + 103 + 104 + 105 + 106 + 10 + 108,
  printedNumber: 1,
  printedLabel: '第1章',
  chapterLabel: '目录单元 9 · 第1章',
})
assert.deepEqual(complexOutline.chapters[83], {
  index: 83,
  chapterNumber: 84,
  title: '1',
  charCount: 5271,
  globalStart: startOfUnit(complexOutline, 84),
  printedNumber: 1,
  printedLabel: '第1章',
  chapterLabel: '目录单元 84 · 第1章',
})
assert.equal(complexOutline.chapters[83].globalStart, complexOutline.chapters[82].globalStart + complexOutline.chapters[82].charCount)

assert.deepEqual(complexOutline.chapters[6], {
  index: 6, chapterNumber: 7, title: null, charCount: 10, globalStart: 101 + 102 + 103 + 104 + 105 + 106,
  printedNumber: null, printedLabel: null, chapterLabel: '目录单元 7 · 无标题',
})
for (const unit of EMPTY_UNITS) {
  const chapter = complexOutline.chapters[unit - 1]
  assert.equal(chapter.title, null)
  assert.equal(chapter.printedNumber, null)
  assert.equal(chapter.printedLabel, null)
  assert.equal(chapter.chapterLabel, `目录单元 ${unit} · 无标题`)
}
for (const unit of [8, 70]) {
  assert.equal(complexOutline.chapters[unit - 1].title, null)
  assert.equal(complexOutline.chapters[unit - 1].printedNumber, null)
}

assert.deepEqual(complexOutline.chapters[74], {
  index: 74, chapterNumber: 75, title: '第一部', charCount: 43210, globalStart: startOfUnit(complexOutline, 75),
  printedNumber: null, printedLabel: null, chapterLabel: '目录单元 75 · 「第一部」',
})
assert.equal(complexOutline.chapters[75].chapterLabel, '目录单元 76 · 「第二部」')
assert.equal(complexOutline.chapters[76].chapterLabel, '目录单元 77 · 「第三部」')
assert.deepEqual(complexOutline.chapters[77], {
  index: 77, chapterNumber: 78, title: '译后记', charCount: 1502,
  globalStart: startOfUnit(complexOutline, 78),
  printedNumber: null, printedLabel: null, chapterLabel: '目录单元 78 · 「译后记」',
})
assert.equal(complexOutline.chapters[74].globalStart + 43210, complexOutline.chapters[75].globalStart, '43210-char volume is followed directly by unit 76')
assert.equal(complexOutline.chapters[98].chapterLabel, '目录单元 99 · 「第二部 雪原」')
assert.equal(complexOutline.chapters[99].chapterLabel, '目录单元 100 · 「第一部 港口新城」')
assert.equal(complexOutline.chapters[99].printedNumber, null)
assert.equal(complexOutline.chapters[99].printedLabel, null)

// Every numeric title is a printed number; every ordinary/volume title is not.
const NON_NUMERIC_UNITS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 99, 100])
for (const chapter of complexOutline.chapters) {
  if (NON_NUMERIC_UNITS.has(chapter.chapterNumber)) {
    assert.equal(chapter.printedNumber, null, `unit ${chapter.chapterNumber} (${chapter.title}) has no printed number`)
    assert.equal(chapter.printedLabel, null)
  } else {
    const printed = Number(chapter.title)
    assert.equal(chapter.printedNumber, printed)
    assert.equal(chapter.printedLabel, `第${printed}章`)
    assert.equal(chapter.chapterLabel, `目录单元 ${chapter.chapterNumber} · 第${printed}章`)
  }
}

// Edge shapes: empty input, elements carrying `number` instead of `index`, junk counts.
assert.deepEqual(buildChapterOutline([]), { totalChapters: 0, totalChars: 0, chapters: [] })
assert.deepEqual(buildChapterOutline(null), { totalChapters: 0, totalChars: 0, chapters: [] })
const numberedOnly = buildChapterOutline([
  { number: 1, title: '第一章 启程', charCount: 5 },
  { number: 2, title: '第二章 归途', charCount: 7 },
])
assert.deepEqual(numberedOnly.chapters.map(({ index, chapterNumber, globalStart, printedNumber, printedLabel, chapterLabel }) => ({
  index, chapterNumber, globalStart, printedNumber, printedLabel, chapterLabel,
})), [
  { index: 0, chapterNumber: 1, globalStart: 0, printedNumber: 1, printedLabel: '第一章', chapterLabel: '目录单元 1 · 第一章 启程' },
  { index: 1, chapterNumber: 2, globalStart: 5, printedNumber: 2, printedLabel: '第二章', chapterLabel: '目录单元 2 · 第二章 归途' },
])
const junk = buildChapterOutline([
  { title: '序', charCount: 'oops' },
  {},
  { title: '   ', charCount: -5 },
  { title: 42, charCount: 3 },
])
assert.equal(junk.totalChapters, 4)
assert.equal(junk.totalChars, 3)
assert.deepEqual(junk.chapters.map((c) => c.charCount), [0, 0, 0, 3])
assert.deepEqual(junk.chapters.map((c) => c.title), ['序', null, null, null])
assert.equal(junk.chapters[0].chapterLabel, '目录单元 1 · 「序」')
assert.equal(junk.chapters[1].chapterLabel, '目录单元 2 · 无标题')
assert.equal(junk.chapters[3].chapterLabel, '目录单元 4 · 无标题')

// Long titles keep the raw title in `title`; only the label is shortened.
const longTitle = '雾港少年与失踪的灯塔守望人'.repeat(5)
const longOutline = buildChapterOutline([{ index: 0, title: longTitle, charCount: 80 }])
assert.equal(longOutline.chapters[0].title, longTitle)
assert.equal(longOutline.chapters[0].charCount, 80)
assert.equal(longOutline.chapters[0].printedNumber, null)
assert.equal(longOutline.chapters[0].chapterLabel, `目录单元 1 · ${Array.from(longTitle).slice(0, 48).join('')}…`)
assert.ok(!longOutline.chapters[0].chapterLabel.includes(longTitle))
assert.equal(longOutline.totalChars, 80)
const longMarkerOutline = buildChapterOutline([{ title: longMarker, charCount: 1 }])
assert.equal(longMarkerOutline.chapters[0].title, longMarker)
assert.equal(longMarkerOutline.chapters[0].printedNumber, 1)
assert.equal(longMarkerOutline.chapters[0].printedLabel, '第一章')
assert.equal(longMarkerOutline.chapters[0].chapterLabel, `目录单元 1 · ${longMarkerDisplay}`)

/* -------------------------------------------------------------------------- */
/* 4. Printed-marker forms (unit titles with every supported spelling)         */
/* -------------------------------------------------------------------------- */

const smallInput = SMALL_TITLES.map((title, index) => ({ index, title, charCount: 10 + index }))
const smallBefore = clone(smallInput)
const small = buildChapterOutline(smallInput)
assert.deepEqual(smallInput, smallBefore)
assert.equal(small.totalChapters, SMALL_TITLES.length)

const expectedSmall = [
  // unit, title, printedNumber, printedLabel, chapterLabel
  [1, '序章 雨夜', null, null, '目录单元 1 · 「序章 雨夜」'],
  [2, '第一章 启程', 1, '第一章', '目录单元 2 · 第一章 启程'],
  [3, '第二章 迷雾', 2, '第二章', '目录单元 3 · 第二章 迷雾'],
  [4, '第二回 重逢', 2, '第二回', '目录单元 4 · 第二回 重逢'],
  [5, '第3章 归途', 3, '第3章', '目录单元 5 · 第3章 归途'],
  [6, 'Chapter 4: The Escape', 4, 'Chapter 4', '目录单元 6 · Chapter 4: The Escape'],
  [7, 'Ch. 5 - Homecoming', 5, 'Ch. 5', '目录单元 7 · Ch. 5 - Homecoming'],
  [8, '6、暗流', 6, '第6章', '目录单元 8 · 6、暗流'],
  [9, '7. 黎明', 7, '第7章', '目录单元 9 · 7. 黎明'],
  [10, '二十三', 23, '第23章', '目录单元 10 · 第23章'],
  [11, '第三话 约定', 3, '第三话', '目录单元 11 · 第三话 约定'],
  [12, '第二十三回 大结局', 23, '第二十三回', '目录单元 12 · 第二十三回 大结局'],
  [13, 'Prologue: The Beginning', null, null, '目录单元 13 · 「Prologue: The Beginning」'],
  [14, '目录', null, null, '目录单元 14 · 「目录」'],
]
for (const [unit, title, printedNumber, printedLabel, chapterLabel] of expectedSmall) {
  const chapter = small.chapters[unit - 1]
  assert.equal(chapter.chapterNumber, unit)
  assert.equal(chapter.title, title)
  assert.equal(chapter.printedNumber, printedNumber, `printedNumber of ${title}`)
  assert.equal(chapter.printedLabel, printedLabel, `printedLabel of ${title}`)
  assert.equal(chapter.chapterLabel, chapterLabel, `chapterLabel of ${title}`)
}

// More spelling variants, plus near-misses that must stay ordinary titles.
const variantCases = [
  ['第 12 章 海', 12, '第12章'],
  ['第十二章 海', 12, '第十二章'],
  ['第二百零五回 终章', 205, '第二百零五回'],
  ['两百零五', 205, '第205章'],
  ['３、全角数字', 3, '第3章'],
  ['第１２章 全角', 12, '第12章'],
  ['CH. 7 Case', 7, 'Ch. 7'],
  ['Chapter3', 3, 'Chapter 3'],
  ['12）标题', 12, '第12章'],
  ['12：标题', 12, '第12章'],
  ['12-标题', 12, '第12章'],
  ['三、标题', 3, '第3章'],
  ['12 标题', 12, '第12章'],
  ['第一章', 1, '第一章'],
  ['Chapter 9', 9, 'Chapter 9'],
  ['Ch. 9', 9, 'Ch. 9'],
  ['3.14 圆周率', null, null],
  ['3. 14', null, null],
  ['3天的旅行', null, null],
  ['第二部曲', null, null],
]
const variants = buildChapterOutline(variantCases.map(([title], index) => ({ index, title, charCount: 1 })))
variantCases.forEach(([title, printedNumber, printedLabel], index) => {
  const chapter = variants.chapters[index]
  assert.equal(chapter.title, title)
  assert.equal(chapter.printedNumber, printedNumber, `printedNumber of ${title}`)
  assert.equal(chapter.printedLabel, printedLabel, `printedLabel of ${title}`)
})
// `3.14` and `3. 14` are not chapters; `3天的旅行` has no separator; `第二部曲` is not a volume marker.
assert.equal(variants.chapters[16].chapterLabel, '目录单元 17 · 「3.14 圆周率」')
assert.equal(variants.chapters[17].chapterLabel, '目录单元 18 · 「3. 14」')
assert.equal(variants.chapters[18].chapterLabel, '目录单元 19 · 「3天的旅行」')
assert.equal(variants.chapters[19].chapterLabel, '目录单元 20 · 「第二部曲」')

/* -------------------------------------------------------------------------- */
/* 5. resolveChapterHint — directory units                                     */
/* -------------------------------------------------------------------------- */

const outlineBeforeHints = clone(complexOutline)
let res = resolveChapterHint(complexOutline, 9)
assert.deepEqual(Object.keys(res).sort(), ['candidates', 'hint', 'kind', 'note', 'status', 'totalCandidates'])
assert.equal(res.hint, 9)
assert.equal(res.status, 'matched')
assert.equal(res.kind, 'unit')
assert.equal(res.totalCandidates, 1)
assert.equal(res.note, null)
assert.deepEqual(res.candidates, [pick(complexOutline.chapters[8])])
assert.equal(res.candidates[0].chapterLabel, '目录单元 9 · 第1章')
assert.deepEqual(Object.keys(res.candidates[0]).sort(), CANDIDATE_KEYS)

for (const unit of [1, 2, 7, 9, 75, 78, 84, 100]) {
  const r = resolveChapterHint(complexOutline, unit)
  assert.equal(r.status, 'matched', `integer ${unit}`)
  assert.equal(r.kind, 'unit')
  assert.equal(r.totalCandidates, 1)
  assert.equal(r.candidates[0].chapterNumber, unit)
  assert.equal(r.candidates[0].index, unit - 1)
  assert.deepEqual(r.candidates[0], pick(complexOutline.chapters[unit - 1]))
}
for (const bad of [0, -1, 101, 246, 1000]) {
  const r = resolveChapterHint(complexOutline, bad)
  assert.equal(r.status, 'none', `integer ${bad} is out of range`)
  assert.equal(r.kind, 'none')
  assert.equal(r.totalCandidates, 0)
  assert.deepEqual(r.candidates, [])
  assert.equal(r.note, null)
  assert.equal(r.hint, bad)
}
for (const bad of [1.5, 0.5, NaN, Infinity, -Infinity]) {
  const r = resolveChapterHint(complexOutline, bad)
  assert.equal(r.status, 'none', `non-integer number ${bad}`)
  assert.equal(r.kind, 'none')
  assert.equal(r.totalCandidates, 0)
}

const unitForms = [
  ['目录单元 9', 9], ['单元 9', 9], ['#9', 9], ['#9 目录单元', 9], ['#9 单元', 9], ['目录单元 #9', 9],
  ['单元#9', 9], ['# 9', 9], [' 目录单元   9 ', 9], ['＃９', 9], ['#９ 目录单元', 9], ['目录单元九', 9], ['#九', 9],
  ['目录单元 9 · 第1章', 9], ['目录单元 9 · 第一章 启程', 9], ['单元 9 号', 9],
  ['单元 84', 84], ['目录单元 100', 100],
]
for (const [hint, expectedUnit] of unitForms) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.status, 'matched', `unit hint ${JSON.stringify(hint)}`)
  assert.equal(r.kind, 'unit', `unit hint kind ${JSON.stringify(hint)}`)
  assert.equal(r.hint, hint, 'hint is echoed untouched')
  assert.equal(r.note, null, `unit hint ${JSON.stringify(hint)} has no note`)
  assert.deepEqual(unitsOf(r), [expectedUnit], `unit hint ${JSON.stringify(hint)}`)
}
for (const bad of ['目录单元 0', '目录单元 101', '单元 999', '#999', '#0', '目录单元 246']) {
  const r = resolveChapterHint(complexOutline, bad)
  assert.equal(r.status, 'none', `out-of-range unit hint ${bad}`)
  assert.equal(r.kind, 'none')
  assert.equal(r.totalCandidates, 0)
  assert.deepEqual(r.candidates, [])
  assert.equal(r.hint, bad)
}

/* -------------------------------------------------------------------------- */
/* 6. resolveChapterHint — printed numbers (never confused with units)         */
/* -------------------------------------------------------------------------- */

function expectPrinted(hint, units, kind = 'printed-number') {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.hint, hint)
  assert.equal(r.kind, units.length === 0 ? 'none' : kind, `kind for ${JSON.stringify(hint)}`)
  assert.equal(r.status, units.length === 0 ? 'none' : units.length === 1 ? 'matched' : 'ambiguous', `status for ${JSON.stringify(hint)}`)
  assert.equal(r.totalCandidates, units.length, `totalCandidates for ${JSON.stringify(hint)}`)
  assert.deepEqual(unitsOf(r), units, `units for ${JSON.stringify(hint)}`)
  assert.equal(r.note, null, `note for ${JSON.stringify(hint)}`)
  assert.equal(r.candidates.length, Math.min(units.length, MAX_HINT_CANDIDATES))
  for (const candidate of r.candidates) {
    assert.deepEqual(Object.keys(candidate).sort(), CANDIDATE_KEYS)
    assert.deepEqual(candidate, pick(complexOutline.chapters[candidate.chapterNumber - 1]))
  }
  return r
}

// `1` is printed in units 9 and 84 → ambiguous, in reading order, never a silent pick.
const oneByDigits = expectPrinted('1', [9, 84])
assert.equal(oneByDigits.status, 'ambiguous')
assert.deepEqual(oneByDigits.candidates.map((c) => c.chapterLabel), ['目录单元 9 · 第1章', '目录单元 84 · 第1章'])
assert.deepEqual(oneByDigits.candidates.map((c) => c.title), ['1', '1'])
assert.deepEqual(oneByDigits.candidates.map((c) => c.printedNumber), [1, 1])
assert.deepEqual(oneByDigits.candidates.map((c) => c.printedLabel), ['第1章', '第1章'])
assert.deepEqual(oneByDigits.candidates.map((c) => c.index), [8, 83])
assert.deepEqual(oneByDigits.candidates.map((c) => c.charCount), [3919, 5271])
for (const hint of ['第1章', '第一章', '第 1 章', '第１章', 'Chapter 1', 'Ch. 1', 'ch.1', 'CHAPTER 1', 'Chapter1', 'Ch. 1.']) {
  const r = expectPrinted(hint, [9, 84])
  assert.deepEqual(r.candidates, oneByDigits.candidates, `candidates of ${hint}`)
}
assert.equal(expectPrinted('2', [10, 85]).status, 'ambiguous')
for (const hint of ['第2章', '第二章', 'Chapter 2', 'Ch. 2']) {
  assert.deepEqual(unitsOf(expectPrinted(hint, [10, 85])), [10, 85], `units of ${hint}`)
}
for (const hint of ['第3章', '第三章', '第三回', '第三话', 'Chapter 3', 'Ch. 3']) {
  assert.deepEqual(unitsOf(expectPrinted(hint, [11, 86])), [11, 86], `units of ${hint}`)
}
assert.deepEqual(unitsOf(expectPrinted('第15章', [23, 98])), [23, 98])
assert.deepEqual(unitsOf(expectPrinted('15', [23, 98])), [23, 98])
assert.deepEqual(unitsOf(expectPrinted('16', [24])), [24])
assert.deepEqual(unitsOf(expectPrinted('第六十一章', [69])), [69])
assert.deepEqual(unitsOf(expectPrinted('61', [69])), [69])
// Pure digits / Chinese numerals are printed numbers, NOT directory units.
const nineByDigits = expectPrinted('9', [17, 92])
assert.ok(!unitsOf(nineByDigits).includes(9), 'hint "9" must not resolve to directory unit 9')
assert.deepEqual(unitsOf(expectPrinted('二十三', [31])), [31])
assert.deepEqual(unitsOf(expectPrinted('第二十三章', [31])), [31])
assert.equal(expectPrinted('第二十三章', [31]).candidates[0].chapterLabel, '目录单元 31 · 第23章')
// Printed numbers absent from the book.
for (const hint of ['第104章', '第一百零四章', 'Chapter 99', 'Ch. 99', '99', '九十九']) {
  const r = expectPrinted(hint, [])
  assert.equal(r.status, 'none')
  assert.equal(r.kind, 'none')
  assert.deepEqual(r.candidates, [])
}

/* -------------------------------------------------------------------------- */
/* 7. resolveChapterHint — titles: exact first, then substring                 */
/* -------------------------------------------------------------------------- */

function expectTitle(hint, units, { status, note = null } = {}) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.hint, hint)
  assert.equal(r.kind, units.length === 0 ? 'none' : 'title', `kind for ${JSON.stringify(hint)}`)
  assert.equal(r.status, status ?? (units.length === 1 ? 'matched' : units.length === 0 ? 'none' : 'ambiguous'), `status for ${JSON.stringify(hint)}`)
  assert.equal(r.totalCandidates, units.length, `totalCandidates for ${JSON.stringify(hint)}`)
  assert.deepEqual(unitsOf(r), units, `units for ${JSON.stringify(hint)}`)
  assert.equal(r.note, note, `note for ${JSON.stringify(hint)}`)
  return r
}

const afterword = expectTitle('译后记', [78])
assert.deepEqual(afterword.candidates, [pick(complexOutline.chapters[77])])
assert.equal(afterword.candidates[0].chapterLabel, '目录单元 78 · 「译后记」')
assert.equal(afterword.candidates[0].printedNumber, null)
assert.equal(afterword.candidates[0].printedLabel, null)
assert.deepEqual(unitsOf(expectTitle(' 译后记 ', [78])), [78], 'surrounding whitespace is ignored for matching, echoed in hint')
assert.equal(resolveChapterHint(complexOutline, ' 译后记 ').hint, ' 译后记 ')
assert.deepEqual(unitsOf(expectTitle('译 后 记', [78])), [78], 'inner whitespace is ignored')
assert.deepEqual(unitsOf(expectTitle('「译后记」', [78])), [78], 'punctuation is ignored')

// Volume titles resolve by exact title equality — they carry no printed number.
const firstVolume = expectTitle('第一部', [75])
assert.equal(firstVolume.candidates[0].chapterLabel, '目录单元 75 · 「第一部」')
assert.equal(firstVolume.candidates[0].printedNumber, null)
assert.equal(firstVolume.candidates[0].charCount, 43210)
assert.deepEqual(unitsOf(expectTitle('第二部', [76])), [76], 'exact title wins; unit 99 only contains 第二部')
assert.deepEqual(unitsOf(expectTitle('第三部', [77])), [77])
assert.deepEqual(unitsOf(expectTitle('第二部 雪原', [99])), [99])
assert.deepEqual(unitsOf(expectTitle('第二部雪原', [99])), [99], 'whitespace-insensitive exact title')
assert.deepEqual(unitsOf(expectTitle('第一部 港口新城', [100])), [100])
assert.deepEqual(unitsOf(expectTitle('第一部港口新城', [100])), [100])
assert.deepEqual(unitsOf(expectTitle('写在灯塔重新点亮之前', [82])), [82])
// Punctuation-folded exact title.
assert.deepEqual(unitsOf(expectTitle('雾港来客，钟楼守望人', [5])), [5])
assert.deepEqual(unitsOf(expectTitle('雾港来客钟楼守望人', [5])), [5])
assert.deepEqual(unitsOf(expectTitle('雾港来客·钟楼守望人', [5])), [5])

// Duplicate ordinary titles are ambiguous, listed in reading order.
const notesTitle = expectTitle('注释', [71, 79])
assert.equal(notesTitle.status, 'ambiguous')
assert.deepEqual(notesTitle.candidates.map((c) => c.chapterLabel), ['目录单元 71 · 「注释」', '目录单元 79 · 「注释」'])
const copyright = expectTitle('版权信息', [1, 3, 72, 80])
assert.equal(copyright.status, 'ambiguous')
const contents = expectTitle('目录', [4, 73, 81])
assert.equal(contents.status, 'ambiguous')
assert.ok(!unitsOf(contents).includes(2), 'exact matches suppress substring matches such as 总目录')

// Substring matching only applies when there is no exact match.
assert.deepEqual(unitsOf(expectTitle('钟楼', [5])), [5])
assert.deepEqual(unitsOf(expectTitle('港口', [100])), [100])
assert.deepEqual(unitsOf(expectTitle('港口新城', [100])), [100])
assert.deepEqual(unitsOf(expectTitle('译后', [78])), [78])
assert.deepEqual(unitsOf(expectTitle('重新点亮', [82])), [82])
assert.deepEqual(unitsOf(expectTitle('雪原', [99])), [99])
const firstPartial = expectTitle('第一', [75, 100])
assert.equal(firstPartial.status, 'ambiguous')
const secondPartial = expectTitle('第二', [76, 99])
assert.equal(secondPartial.status, 'ambiguous')

// Single-character hints never do substring matching; only exact equality.
for (const hint of ['部', '译', '第', '目', '录', '注', '释', '客']) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.status, 'none', `single-char hint ${hint}`)
  assert.equal(r.kind, 'none')
  assert.deepEqual(r.candidates, [])
  assert.equal(r.totalCandidates, 0)
  assert.equal(r.note, null)
}

/* -------------------------------------------------------------------------- */
/* 8. Volume-qualified hints: candidates kept, qualifier ignored with a note   */
/* -------------------------------------------------------------------------- */

const threePlain = expectPrinted('第3章', [11, 86])
const volumeCases = ['第一部 第3章', '第一部第3章', '第一部·第三章', '第一部: 第3章', '第一部 3', '第一部 三', '第一部 第三回']
for (const hint of volumeCases) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.hint, hint)
  assert.equal(r.status, 'ambiguous', `status for ${hint}`)
  assert.equal(r.kind, 'printed-number', `kind for ${hint}`)
  assert.equal(r.totalCandidates, 2)
  assert.deepEqual(r.candidates, threePlain.candidates, `qualifier must not filter: ${hint}`)
  assert.ok(typeof r.note === 'string' && r.note.length > 0, `note for ${hint}`)
  assert.ok(r.note.includes('第一部'), `note names the qualifier for ${hint}: ${r.note}`)
  assert.ok(r.note.includes('没有部卷归属映射'), `note explains why for ${hint}: ${r.note}`)
  assert.ok(r.note.includes('印刷章节号 3'), `note states what was resolved for ${hint}: ${r.note}`)
}
for (const hint of ['第一卷 第3章', '卷一卷二 第3章']) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.kind, 'printed-number', hint)
  assert.deepEqual(unitsOf(r), [11, 86], hint)
  const expectedLabels = hint === '第一卷 第3章' ? ['第一卷'] : ['卷一', '卷二']
  for (const label of expectedLabels) assert.ok(r.note && r.note.includes(`「${label}」`), `note for ${hint}: ${r.note}`)
}
for (const [hint, label] of [['卷一 第三回', '卷一'], ['第二卷·3', '第二卷'], ['上卷 第3章', '上卷'], ['第1部 第3章', '第1部'], ['第 2 卷 第3章', '第2卷']]) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.kind, 'printed-number', hint)
  assert.deepEqual(unitsOf(r), [11, 86], hint)
  assert.ok(r.note && r.note.includes(`「${label}」`), `note for ${hint}: ${r.note}`)
}
// A unique printed number behind a qualifier is still matched, and still carries the note.
const volumeUnique = resolveChapterHint(complexOutline, '第二部 第61章')
assert.equal(volumeUnique.status, 'matched')
assert.equal(volumeUnique.kind, 'printed-number')
assert.deepEqual(unitsOf(volumeUnique), [69])
assert.ok(volumeUnique.note && volumeUnique.note.includes('第二部') && volumeUnique.note.includes('61'))
// No candidates at all behind a qualifier: none + explanatory note.
const volumeMissing = resolveChapterHint(complexOutline, '第一部 第999章')
assert.equal(volumeMissing.status, 'none')
assert.equal(volumeMissing.kind, 'none')
assert.deepEqual(volumeMissing.candidates, [])
assert.equal(volumeMissing.totalCandidates, 0)
assert.ok(volumeMissing.note && volumeMissing.note.includes('第一部') && volumeMissing.note.includes('999'))
assert.equal(volumeMissing.hint, '第一部 第999章')
// A qualifier followed by a title fragment is NOT treated as a chapter number.
const qualifierTitle = resolveChapterHint(complexOutline, '第一部 港口')
assert.equal(qualifierTitle.status, 'matched')
assert.equal(qualifierTitle.kind, 'title')
assert.deepEqual(unitsOf(qualifierTitle), [100])
assert.equal(qualifierTitle.note, null, 'no qualifier note when the hint resolved as a title')
assert.equal(resolveChapterHint(complexOutline, '第二部 雪原').kind, 'title')
assert.equal(resolveChapterHint(complexOutline, '第二部 雪原').note, null)
// A hint that is nothing but a volume title is a plain exact-title match.
const justVolume = resolveChapterHint(complexOutline, '第一部')
assert.equal(justVolume.kind, 'title')
assert.deepEqual(unitsOf(justVolume), [75])
assert.equal(justVolume.note, null)
// Volume-like subtitles such as 第二部曲 are ordinary titles.
const waltz = resolveChapterHint(complexOutline, '第二部曲')
assert.equal(waltz.status, 'none')

// A printed-number marker may carry a topic suffix, with or without a volume
// qualifier. The leading marker still selects every unit with that printed
// number; an exact full title keeps its existing title-level uniqueness.
const threeUnits = unitsOf(threePlain)
for (const hint of ['第3章 启程', '第三回 启程', '第 3 章 未知题外话']) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.kind, 'printed-number', `suffixed marker kind: ${hint}`)
  assert.deepEqual(unitsOf(r), threeUnits, `suffixed marker units: ${hint}`)
  assert.equal(r.note, null)
}
for (const hint of ['第一部 第3章 启程', '第一卷 第三回 启程', '第一部 第三章 无题']) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.kind, 'printed-number', `volume + suffixed marker kind: ${hint}`)
  assert.deepEqual(unitsOf(r), threeUnits, `volume + suffixed marker units: ${hint}`)
  assert.ok(r.note && r.note.includes('没有部卷归属映射'), `volume + suffixed marker note: ${hint}`)
}
const oneByNumber = unitsOf(resolveChapterHint(small, '第1章'))
for (const hint of ['第一章 不存在的小标题', '第一章 启程（误写）']) {
  const r = resolveChapterHint(small, hint)
  assert.equal(r.kind, 'printed-number', `suffixed marker without volume: ${hint}`)
  assert.deepEqual(unitsOf(r), oneByNumber, `suffixed marker without volume: ${hint}`)
}
const exactTitleWithTopic = resolveChapterHint(small, 'Chapter 4: The Escape')
assert.equal(exactTitleWithTopic.kind, 'title', 'an exact full title still uses title-level matching')
assert.deepEqual(unitsOf(exactTitleWithTopic), [6])
assert.equal(resolveChapterHint(small, '第4章 一段题外话').kind, 'printed-number')
assert.deepEqual(unitsOf(resolveChapterHint(small, '第4章 一段题外话')), unitsOf(resolveChapterHint(small, '第4章')))

/* -------------------------------------------------------------------------- */
/* 9. Candidate cap, truncation note, empty / invalid hints, immutability      */
/* -------------------------------------------------------------------------- */

assert.equal(MAX_HINT_CANDIDATES, 30)
const thirtyFive = buildChapterOutline(Array.from({ length: 35 }, (_, index) => ({ title: '附录', charCount: 10 })))
const truncated = resolveChapterHint(thirtyFive, '附录')
assert.equal(truncated.status, 'ambiguous')
assert.equal(truncated.kind, 'title')
assert.equal(truncated.totalCandidates, 35, 'totalCandidates is the true pre-truncation total')
assert.equal(truncated.candidates.length, 30)
assert.deepEqual(truncated.candidates.map((c) => c.chapterNumber), Array.from({ length: 30 }, (_, i) => i + 1))
assert.ok(truncated.note && truncated.note.includes('35') && truncated.note.includes('30'), `truncation note: ${truncated.note}`)
assert.equal(resolveChapterHint(thirtyFive, 35).status, 'matched', 'integer 35 still addresses unit 35 directly')
assert.equal(resolveChapterHint(thirtyFive, 35).candidates[0].chapterLabel, '目录单元 35 · 「附录」')

const manyPrintedInput = Array.from({ length: 35 }, (_, index) => ({ title: `第7章 短篇${index + 1}`, charCount: 10 }))
const manyPrinted = buildChapterOutline(manyPrintedInput)
const printedTruncated = resolveChapterHint(manyPrinted, '第7章')
assert.equal(printedTruncated.kind, 'printed-number')
assert.equal(printedTruncated.status, 'ambiguous')
assert.equal(printedTruncated.totalCandidates, 35)
assert.equal(printedTruncated.candidates.length, 30)
assert.ok(printedTruncated.note && printedTruncated.note.includes('35') && printedTruncated.note.includes('30'))
const combinedNote = resolveChapterHint(manyPrinted, '第一部 第7章')
assert.equal(combinedNote.totalCandidates, 35)
assert.equal(combinedNote.candidates.length, 30)
assert.ok(combinedNote.note && combinedNote.note.includes('第一部') && combinedNote.note.includes('35'), `combined note: ${combinedNote.note}`)
assert.ok(combinedNote.note.includes('；'), 'notes are joined into one string')
assert.equal(resolveChapterHint(manyPrinted, '第7章 短篇35').kind, 'title')
assert.deepEqual(unitsOf(resolveChapterHint(manyPrinted, '第7章 短篇35')), [35])

// Empty, malformed and unknown hints never throw and never invent candidates.
for (const [hint, expectedEcho] of [['', ''], ['   ', '   '], ['\n\t', '\n\t'], [null, null], [undefined, undefined], [{}, undefined]]) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.status, 'none')
  assert.equal(r.kind, 'none')
  assert.deepEqual(r.candidates, [])
  assert.equal(r.totalCandidates, 0)
  assert.equal(r.note, null)
  if (expectedEcho !== undefined) assert.equal(r.hint, expectedEcho)
}
for (const hint of ['不存在的标题', '第九十九章', '第零百章', 'Chapter 99', '目录单元', '单元', '#', '---']) {
  const r = resolveChapterHint(complexOutline, hint)
  assert.equal(r.status, 'none', `unknown hint ${JSON.stringify(hint)}`)
  assert.equal(r.kind, 'none')
  assert.deepEqual(r.candidates, [])
  assert.equal(r.totalCandidates, 0)
  assert.equal(r.hint, hint)
}
assert.equal(resolveChapterHint(null, '译后记').status, 'none')
assert.equal(resolveChapterHint({}, '译后记').status, 'none')
assert.equal(resolveChapterHint(buildChapterOutline([]), 1).status, 'none')
assert.equal(resolveChapterHint(buildChapterOutline([]), '译后记').status, 'none')

// Results are plain JSON and resolving never mutates the outline or hint objects.
const sampleResults = [
  resolveChapterHint(complexOutline, 9), resolveChapterHint(complexOutline, '第1章'), resolveChapterHint(complexOutline, '译后记'),
  resolveChapterHint(complexOutline, '第一部 第3章'), resolveChapterHint(complexOutline, '附录'),
  resolveChapterHint(complexOutline, '钟楼'), resolveChapterHint(complexOutline, '不存在的标题'),
]
for (const r of sampleResults) assert.deepEqual(JSON.parse(JSON.stringify(r)), r, 'resolution round-trips through JSON')
assert.deepEqual(complexOutline, outlineBeforeHints, 'resolveChapterHint must not mutate the outline')
assert.deepEqual(complexInput, complexInputBefore, 'fixture inputs stay untouched')

/* -------------------------------------------------------------------------- */
/* 10. resolveChapterHint on the small title-form outline                      */
/* -------------------------------------------------------------------------- */

const smallBeforeHints = clone(small)
assert.deepEqual(unitsOf(resolveChapterHint(small, 10)), [10])
assert.equal(resolveChapterHint(small, 10).kind, 'unit')
assert.equal(resolveChapterHint(small, 10).candidates[0].chapterLabel, '目录单元 10 · 第23章', 'directory unit 10 is unit 10 even though its title is printed 23')
assert.equal(resolveChapterHint(small, 11).candidates[0].chapterLabel, '目录单元 11 · 第三话 约定')

// Printed numbers group every unit that prints the same number, across marker styles.
assert.deepEqual(unitsOf(resolveChapterHint(small, '第3章')), [5, 11])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第三章')), [5, 11])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第三回')), [5, 11])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第三话')), [5, 11])
assert.deepEqual(unitsOf(resolveChapterHint(small, '3')), [5, 11])
assert.equal(resolveChapterHint(small, '第3章').kind, 'printed-number')
assert.deepEqual(unitsOf(resolveChapterHint(small, '第2章')), [3, 4])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第二回')), [3, 4])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第二章')), [3, 4])
assert.deepEqual(resolveChapterHint(small, '第二回').candidates.map((c) => c.chapterLabel), ['目录单元 3 · 第二章 迷雾', '目录单元 4 · 第二回 重逢'])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第二十三章')), [10, 12])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第23章')), [10, 12])
assert.deepEqual(unitsOf(resolveChapterHint(small, '二十三')), [10, 12])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第二十三回')), [10, 12], 'bare 回 marker selects all printed 23 units')
assert.deepEqual(resolveChapterHint(small, '第23章').candidates.map((c) => c.chapterLabel), ['目录单元 10 · 第23章', '目录单元 12 · 第二十三回 大结局'])
// A full title (with topic text) resolves by title, narrowing to the exact unit.
const fullChineseTitle = resolveChapterHint(small, '第二十三回 大结局')
assert.equal(fullChineseTitle.kind, 'title')
assert.deepEqual(unitsOf(fullChineseTitle), [12])
const fullChapterTitle = resolveChapterHint(small, '第一章 启程')
assert.equal(fullChapterTitle.kind, 'title')
assert.deepEqual(unitsOf(fullChapterTitle), [2])
assert.equal(fullChapterTitle.candidates[0].chapterLabel, '目录单元 2 · 第一章 启程')
assert.deepEqual(unitsOf(resolveChapterHint(small, '第一章')), [2])
assert.equal(resolveChapterHint(small, '第一章').kind, 'printed-number')
assert.deepEqual(unitsOf(resolveChapterHint(small, '序章 雨夜')), [1])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第6章')), [8])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第7章')), [9])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第4章')), [6])
assert.deepEqual(unitsOf(resolveChapterHint(small, '第5章')), [7])

// English markers and title matching.
for (const hint of ['Chapter 4', 'Ch. 4', 'ch.4', 'Chapter4', '第4章', '4']) {
  assert.deepEqual(unitsOf(resolveChapterHint(small, hint)), [6], `English printed marker ${hint}`)
}
assert.deepEqual(unitsOf(resolveChapterHint(small, 'Chapter 5')), [7])
assert.deepEqual(unitsOf(resolveChapterHint(small, 'Ch. 5 - Homecoming')), [7])
assert.equal(resolveChapterHint(small, 'Ch. 5 - Homecoming').kind, 'title')
assert.deepEqual(unitsOf(resolveChapterHint(small, 'Chapter 4: The Escape')), [6])
assert.equal(resolveChapterHint(small, 'Chapter 4: The Escape').kind, 'title')
assert.deepEqual(unitsOf(resolveChapterHint(small, 'chapter 4 the escape')), [6], 'title exact is case/punctuation insensitive')
assert.deepEqual(unitsOf(resolveChapterHint(small, 'PROLOGUE — the beginning')), [13])
assert.deepEqual(unitsOf(resolveChapterHint(small, 'Prologue: The Beginning')), [13])
assert.equal(resolveChapterHint(small, 'Prologue: The Beginning').kind, 'title')
assert.deepEqual(unitsOf(resolveChapterHint(small, 'prologue')), [13])
assert.deepEqual(unitsOf(resolveChapterHint(small, 'The Escape')), [6])
assert.deepEqual(unitsOf(resolveChapterHint(small, '雨夜')), [1])
assert.deepEqual(unitsOf(resolveChapterHint(small, '序章')), [1])
assert.deepEqual(unitsOf(resolveChapterHint(small, '归途')), [5])
assert.deepEqual(unitsOf(resolveChapterHint(small, '迷雾')), [3])
assert.deepEqual(unitsOf(resolveChapterHint(small, '目录')), [14])
assert.equal(resolveChapterHint(small, '序').status, 'none')
assert.equal(resolveChapterHint(small, '录').status, 'none')
assert.equal(resolveChapterHint(small, '第8章').status, 'none')
assert.equal(resolveChapterHint(small, 'Chapter 9').status, 'none')
assert.equal(resolveChapterHint(small, '第八回').status, 'none')
assert.equal(resolveChapterHint(small, '不存在').status, 'none')
assert.deepEqual(small, smallBeforeHints, 'resolveChapterHint must not mutate the outline')

console.log('chapter-map pure checks passed:', {
  chineseCases: chineseCases.length,
  displayCases: displayCases.length,
  printedForms: expectedSmall.length + variantCases.length,
  hintChecks: unitForms.length + volumeCases.length + 40,
})

console.log('chapter-map smoke tests passed')
