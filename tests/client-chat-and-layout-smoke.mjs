// Chat tool card, navigation bus, divider helper and CSS contrast regression checks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const src = (name) => readFileSync(path.join(root, 'src/client', name), 'utf8')

// 1. The page-scoped `button { color: inherit }` reset must stay at zero
// specificity. Primary buttons use a brand-tinted surface with label text so
// they remain readable even in custom themes where brand and bg-base are both
// near-white (the old solid brand fill + bg-base text became blank there).
const css = src('styles.css')
assert.match(css, /:where\(\.epubx-page\) :where\(button, input, select, textarea\)\s*\{[^}]*color:\s*inherit;/s,
  'type reset is zero-specificity and covers textarea')
assert.ok(!/\.epubx-page button,/.test(css), 'old high-specificity button reset is gone')
const primaryRule = css.match(/\.epubx-btn-primary,\s*\n\.epubx-btn-ai\s*\{([^}]*)\}/s)
assert.ok(primaryRule, 'primary/ai button rule exists')
assert.match(primaryRule[1], /background:\s*color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 12%, var\(--dsw-alias-bg-layer-1\)\)/,
  'primary background uses a brand-tinted raised surface')
assert.match(primaryRule[1], /color:\s*var\(--dsw-alias-label-primary\)/,
  'primary foreground uses label text on the surface instead of bg-base')
assert.ok(!/color:\s*var\(--dsw-alias-bg-base\)/.test(primaryRule[1]),
  'primary text does not rely on bg-base, which can equal the brand fill in custom themes')
assert.match(css, /\.epubx-btn-primary:hover:not\(:disabled\),\s*\n\.epubx-btn-ai:hover:not\(:disabled\)\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 22%, var\(--dsw-alias-bg-layer-1\)\)/s,
  'primary hover keeps the readable label on a stronger brand tint')
assert.match(css, /\.epubx-workspace\s*\{[^}]*min\(var\(--epubx-side-width, 500px\), calc\(100% - 470px\)\)/s,
  'wider 500px default side panel with a reader width reserved')
assert.match(css, /\.epubx-reader-body\s*\{[^}]*max-width:\s*680px/s, 'reader measure is slightly narrower')
assert.match(css, /\.epubx-splitter\s*\{[^}]*cursor:\s*col-resize/s, 'divider is draggable')

const store = new Map()
const fakeReact = {
  Fragment: 'Fragment',
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children }
  },
}
const context = {
  React: fakeReact,
  h: fakeReact.createElement,
  console,
  window: {
    localStorage: { getItem: (key) => store.has(key) ? store.get(key) : null, setItem: (key, value) => store.set(key, String(value)) },
    requestAnimationFrame() { return 1 }, cancelAnimationFrame() {}, matchMedia() { return { matches: false } },
  },
  globalThis: null,
}
context.globalThis = context
vm.createContext(context)
vm.runInContext([
  src('locales.js'), src('core.js'), src('components.js'), src('app.js'), src('agent-tools.js'),
  'this.__test = { EpubLookupToolView, EpubReadContextToolView, TOOL_VIEW_STYLES, pageIntentBus, clampSideWidth, readStoredSideWidth, SIDE_WIDTH_DEFAULT, DICT_ZH, DICT_EN };',
].join('\n'), context)
const { EpubLookupToolView, EpubReadContextToolView, TOOL_VIEW_STYLES, pageIntentBus, clampSideWidth, readStoredSideWidth, SIDE_WIDTH_DEFAULT, DICT_ZH, DICT_EN } = context.__test
const t = (key, params) => {
  let value = DICT_ZH[key]
  if (value === undefined) throw new Error(`missing locale key ${key}`)
  if (params) value = value.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
  return value
}

function findAll(node, predicate, found = []) {
  if (node === null || node === undefined || typeof node === 'string' || typeof node === 'number' || typeof node === 'function') return found
  if (Array.isArray(node)) { for (const child of node) findAll(child, predicate, found); return found }
  if (typeof node === 'object' && 'type' in node) {
    if (predicate(node)) found.push(node)
    if (node.children !== undefined) findAll(node.children, predicate, found)
  }
  return found
}
function collectText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (node && typeof node === 'object' && 'type' in node) return collectText(node.children)
  return ''
}

// 2. Divider helpers and the tab-wide-safe storage value.
assert.equal(SIDE_WIDTH_DEFAULT, 500)
assert.equal(clampSideWidth(10), 340)
assert.equal(clampSideWidth(9999), 760)
assert.equal(clampSideWidth(600, 520), 520)
assert.equal(clampSideWidth('not-a-number'), 500)
assert.equal(readStoredSideWidth(), 500)
store.set('epubx.sideWidth.v1', JSON.stringify(620))
assert.equal(readStoredSideWidth(), 620)
store.set('epubx.sideWidth.v1', '{broken')
assert.equal(readStoredSideWidth(), 500)

// 3. Tool card preparing / success / no-hit / error states.
const opened = []
const openSearchPanel = (intent) => opened.push(intent)
const argsRaw = JSON.stringify({ query: '哈利', kind: 'character', limit: 1 })
const preparing = EpubLookupToolView({ phase: 'preparing', block: { phase: 'preparing', argsRaw }, t, openSearchPanel })
assert.ok(collectText(preparing).includes('EPUB 本地检索'))
assert.ok(collectText(preparing).includes('正在本地索引中查询“哈利”'))
assert.equal(findAll(preparing, (n) => n.type === 'button').length, 0, 'no open button while running')
assert.ok(TOOL_VIEW_STYLES.includes('.epubx-toolcard-open'), 'tool card has its own scoped button styles')
const toolOpenRule = TOOL_VIEW_STYLES.match(/\.epubx-toolcard-open \{([^}]*)\}/)
assert.ok(toolOpenRule, 'chat card open button rule exists')
assert.ok(toolOpenRule[1].includes('color: var(--dsw-alias-label-primary)'),
  'chat card open button keeps readable label text on a brand-tinted surface')
assert.ok(!toolOpenRule[1].includes('color: var(--dsw-alias-bg-base)'),
  'chat card open button no longer relies on bg-base for text in custom themes')
assert.ok(TOOL_VIEW_STYLES.includes('.epubx-toolcard-preview'), 'chat card styles include the source preview block')
assert.ok(TOOL_VIEW_STYLES.includes('.epubx-toolcard-book') && TOOL_VIEW_STYLES.includes('text-overflow: ellipsis'), 'long book titles are confined to a small ellipsized line')

const meta = {
  kind: 'character', bookId: 'book-1', bookTitle: '测试之书：雾港来信', query: '哈利',
  total: 7, shown: 1, mode: 'keyword', approximate: false,
  firstHit: { chapterIndex: 0, chapterNumber: 1, start: 21, end: 23 },
}
const block = { kind: 'result', call: { name: 'epub_lookup', argsRaw }, meta, content: [{ type: 'text', text: '本地索引结果' }], isError: false }
const done = EpubLookupToolView({ phase: 'result', block, t, openSearchPanel })
const doneText = collectText(done)
assert.ok(doneText.includes('《测试之书：雾港来信》'))
assert.ok(doneText.includes('人物出场'))
assert.ok(doneText.includes('1/7 条命中'))
const opens = findAll(done, (n) => n.type === 'button')
assert.equal(opens.length, 1)
assert.equal(opens[0].props.className, 'epubx-toolcard-open')
assert.ok(collectText(opens[0]).includes('在插件中打开并定位'))
opens[0].props.onClick()
assert.deepEqual(JSON.parse(JSON.stringify(opened)), [{ kind: 'character', bookId: 'book-1', query: '哈利', firstHit: { chapterIndex: 0, start: 21, end: 23 } }])

// 3b. New rich metadata: the card shows the hit query/chapter and a highlighted preview before jumping,
// even when the book title is very long.
const longTitle = '一本书名特别特别长的测试之书：雾港来信、钟楼约定与所有没有说出口的告别（完整典藏纪念版）'
const previewMeta = {
  ...meta, bookTitle: longTitle, progressChapter: 12, savedProfileCount: 2, shown: 1, total: 7,
  firstHit: {
    chapterIndex: 0, chapterNumber: 1, chapterTitle: '第一章 初到雾港', chapterChar: 22, start: 21, end: 23,
    approximate: false, coverage: null,
    preview: { before: '清晨的雾还没散，', match: '哈利', after: '·波特提着一只旧皮箱走下码头。', beforeTruncated: false, afterTruncated: true },
  },
}
const previewCard = EpubLookupToolView({ phase: 'result', block: { ...block, meta: previewMeta }, t, openSearchPanel })
const previewText = collectText(previewCard)
for (const expected of ['EPUB 本地检索', '人物出场', longTitle, '查询“哈利”', '目录单元 1 · 第一章 初到雾港', '本单元第 22 字', '命中 1/7', '清晨的雾还没散，', '·波特提着一只旧皮箱走下码头。', '阅读进度：仅检索到目录单元 12', '另有 2 份人物档案匹配']) {
  assert.ok(previewText.includes(expected), `rich chat card includes ${expected}`)
}
const previewNodes = findAll(previewCard, (n) => n.props.className === 'epubx-toolcard-preview')
assert.equal(previewNodes.length, 1, 'preview block is present alongside the long title')
const previewMark = findAll(previewNodes[0], (n) => n.type === 'mark')
assert.equal(collectText(previewMark[0]), '哈利', 'matched term is highlighted inside the preview')
assert.ok(collectText(previewNodes[0]).endsWith('…'), 'truncated preview keeps an ellipsis')
const longBookLine = findAll(previewCard, (n) => n.props.className === 'epubx-toolcard-book')
assert.equal(longBookLine[0].props.title, longTitle, 'full long title remains available as a tooltip')
assert.equal(findAll(previewCard, (n) => n.type === 'button').length, 1)

// 4. Locate-mode and approximate results open the source-locator tab intent.
const locateMeta = { ...meta, kind: 'text', mode: 'approximate', approximate: true, total: 1, shown: 1, query: '她沿着石阶……风从窗缝' }
const locateDone = EpubLookupToolView({ phase: 'result', block: { ...block, meta: locateMeta }, t, openSearchPanel })
assert.ok(collectText(locateDone).includes('近似定位'))
findAll(locateDone, (n) => n.type === 'button')[0].props.onClick()
assert.deepEqual(JSON.parse(JSON.stringify(opened.at(-1))), { kind: 'text', bookId: 'book-1', query: locateMeta.query, firstHit: { chapterIndex: 0, start: 21, end: 23 } })

const approxPreview = EpubLookupToolView({ phase: 'result', block: { ...block, meta: {
  ...previewMeta, kind: 'text', mode: 'approximate', approximate: true, query: '她沿着石阶……风从窗缝',
  firstHit: { ...previewMeta.firstHit, approximate: true, coverage: 92 },
} }, t, openSearchPanel })
assert.ok(collectText(approxPreview).includes('近似定位'))
assert.ok(collectText(approxPreview).includes('近似 92%'))

const noHits = EpubLookupToolView({ phase: 'result', block: { ...block, meta: { ...meta, total: 0, shown: 0, firstHit: null } }, t, openSearchPanel })
assert.ok(collectText(noHits).includes('没有找到匹配'))
assert.equal(findAll(noHits, (n) => n.type === 'button').length, 0, 'no open button without a hit')
const failed = EpubLookupToolView({ phase: 'result', block: { ...block, isError: true, content: [{ type: 'text', text: 'query 过长：请缩短' }] }, t, openSearchPanel })
assert.ok(collectText(failed).includes('query 过长'))
assert.equal(findAll(failed, (n) => n.props.role === 'alert').length, 1)
assert.equal(findAll(failed, (n) => n.type === 'button').length, 0)

// 4b. Keyword-candidate lookup card: ranking mode, keywords shown, no single-target jump.
const keywordArgsRaw = JSON.stringify({ keywords: ['哈利', '猫头鹰'], limit: 3 })
const keywordMeta = {
  ...previewMeta, kind: 'text', mode: 'keywords', approximate: false, query: '哈利 · 猫头鹰',
  keywords: ['哈利', '猫头鹰'], openable: false, shown: 1, total: 2,
  firstHit: { ...previewMeta.firstHit, chapterNumber: 2, chapterIndex: 1, chapterTitle: '钟楼下的约定', chapterLabel: '目录单元 2 · 第二章 钟楼下的约定', chapterChar: 5 },
}
const keywordCard = EpubLookupToolView({ phase: 'result', block: { ...block, call: { name: 'epub_lookup', argsRaw: keywordArgsRaw }, meta: keywordMeta }, t, openSearchPanel })
const keywordText = collectText(keywordCard)
for (const expected of ['关键词候选', '关键词：哈利、猫头鹰', '目录单元 2 · 第二章 钟楼下的约定', '本单元第 5 字', '命中 1/2']) {
  assert.ok(keywordText.includes(expected), `keyword card includes ${expected}`)
}
assert.equal(findAll(keywordCard, (n) => n.type === 'button').length, 0, 'keyword candidates do not get a single-target jump button')
const keywordPreparing = EpubLookupToolView({ phase: 'preparing', block: { phase: 'preparing', argsRaw: keywordArgsRaw }, t, openSearchPanel })
assert.ok(collectText(keywordPreparing).includes('正在本地索引中检索关键词“哈利、猫头鹰”'))

// 4c. Context-read card summarizes the read without repeating thousands of source characters.
const readMeta = {
  tool: 'read', bookId: 'book-1', bookTitle: '测试之书：雾港来信',
  primaryChapterIndex: 0, primaryChapterNumber: 1, primaryChapterLabel: '目录单元 1 · 第一章 初到雾港',
  anchorStart: 21, anchorEnd: 23, returnedChars: 600, maxChars: 1200,
  remainingAfterChars: 300, unreadBeforeChars: 40, hasMore: true, continued: false,
  chapters: [
    { chapterIndex: 0, chapterNumber: 1, chapterLabel: '目录单元 1 · 第一章 初到雾港', from: 0, to: 600 },
    { chapterIndex: 1, chapterNumber: 2, chapterLabel: '目录单元 2 · 第二章 钟楼下的约定', from: 0, to: 50 },
  ],
  progressApplied: 1, progressAppliedLabel: '目录单元 1 · 第一章 初到雾港', progressBypassed: false, clippedByProgress: false,
}
const readBlock = { kind: 'result', call: { name: 'epub_read_context', argsRaw: '{}' }, meta: readMeta, content: [{ type: 'text', text: '模型看到的上下文原文' }], isError: false }
const readCard = EpubReadContextToolView({ phase: 'result', block: readBlock, t })
const readText = collectText(readCard)
for (const expected of [
  'EPUB 上下文读取', '原文节选', '目录单元 1 · 第一章 初到雾港', '读取 600 / 1,200 字',
  '读取范围（2 个目录单元）', '还有后续：可用续读游标继续读取', '后续还可读取约 300 字',
  '此前省略约 40 字', '阅读进度：仅到目录单元 1 · 第一章 初到雾港', '锚点：章内字符偏移 21–23（0 起始，不含结尾）',
  '原文节选已交给模型；卡片不展开正文',
]) {
  assert.ok(readText.includes(expected), `read card includes ${expected}`)
}
assert.equal(findAll(readCard, (n) => n.type === 'button').length, 0, 'read card is a summary only')
assert.ok(!readText.includes('模型看到的上下文原文'), 'read card does not dump the source text into the transcript view')
const readRanges = findAll(readCard, (n) => typeof n.props.title === 'string' && n.props.title.startsWith('章内字符偏移'))
assert.equal(readRanges.length, 2)
assert.equal(readRanges[0].props.title, '章内字符偏移 0–600（0 起始，不含结尾）')
const readRunning = EpubReadContextToolView({ phase: 'preparing', block: { phase: 'preparing', argsRaw: '{}' }, t })
assert.ok(collectText(readRunning).includes('正在读取原文上下文…'))
const readCursorRunning = EpubReadContextToolView({ phase: 'preparing', block: { phase: 'preparing', argsRaw: JSON.stringify({ cursor: 'abc' }) }, t })
assert.ok(collectText(readCursorRunning).includes('正在按续读游标继续读取原文…'))
const readFailed = EpubReadContextToolView({ phase: 'result', block: { ...readBlock, isError: true, content: [{ type: 'text', text: '阅读进度限制：不能读取这一章' }] }, t })
assert.ok(collectText(readFailed).includes('阅读进度限制：不能读取这一章'))
assert.equal(findAll(readFailed, (n) => n.props.role === 'alert').length, 1)
const readNoMeta = EpubReadContextToolView({ phase: 'result', block: { kind: 'result', meta: null, content: [] }, t })
assert.ok(collectText(readNoMeta).includes('没有可展示的摘要'))
const readSparse = EpubReadContextToolView({ phase: 'result', block: { kind: 'result', meta: { tool: 'read' }, content: [] }, t })
assert.ok(collectText(readSparse).includes('未标注主章'))
const readBypass = EpubReadContextToolView({ phase: 'result', block: { kind: 'result', meta: { ...readMeta, progressBypassed: true, progressApplied: null, hasMore: false, clippedByProgress: true }, content: [] }, t })
const bypassText = collectText(readBypass)
for (const expected of ['已越过进度', '已按你的授权越过阅读进度限制', '邻章范围已按阅读进度截断', '本次读取计划已读到末尾']) {
  assert.ok(bypassText.includes(expected), `bypass read card includes ${expected}`)
}

// 5. Pending navigation intent is consumed exactly once by the page.
assert.equal(pageIntentBus.take(), null)
pageIntentBus.publish({ kind: 'character', bookId: 'book-1', query: '哈利' })
assert.deepEqual(JSON.parse(JSON.stringify(pageIntentBus.take())), { kind: 'character', bookId: 'book-1', query: '哈利' })
assert.equal(pageIntentBus.take(), null)
const live = []
const unsubscribe = pageIntentBus.subscribe((intent) => live.push(intent))
pageIntentBus.publish({ kind: 'text', bookId: 'book-1', query: '石阶' })
assert.equal(live.length, 1)
unsubscribe()

assert.deepEqual(Object.keys(DICT_EN).sort(), Object.keys(DICT_ZH).sort())
console.log('client chat card and layout checks passed:', { total: 8, cssContrast: 'ok', toolCards: 6 })
