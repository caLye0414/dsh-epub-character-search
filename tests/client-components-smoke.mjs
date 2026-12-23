// Lightweight component-tree checks for pure presentational components. They
// do not stand in for browser rendering; they guard the element-building
// functions against missing locales, bad props, or leftover status widgets.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const src = (name) => readFileSync(path.join(root, 'src/client', name), 'utf8')

let hookIndex = 0
const refs = []
const effects = []
const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children }
  },
  useState(initial) { hookIndex += 1; return [typeof initial === 'function' ? initial() : initial, () => {}] },
  useRef(initial) {
    const index = hookIndex++
    if (refs[index] === undefined) refs[index] = { current: initial }
    return refs[index]
  },
  useMemo(fn) { return fn() },
  useEffect(fn) { effects.push(fn) },
}
const context = { React: fakeReact, h: fakeReact.createElement, console, window: { requestAnimationFrame() {}, cancelAnimationFrame() {}, matchMedia() { return { matches: false } } }, globalThis: null }
context.globalThis = context
vm.createContext(context)
vm.runInContext(
  [src('locales.js'), src('core.js'), src('components.js'),
    'this.__test = { Icon, ProgressBar, NoticeBanner, HitCard, ProfileCard, LocateHitCard, locateMatchText, ReaderPane, PanelIcon, chapterDisplay, DICT_ZH, DICT_EN, formatNumber, normalizeKey };'].join('\n'),
  context,
)
const { Icon, ProgressBar, NoticeBanner, HitCard, ProfileCard, LocateHitCard, locateMatchText, ReaderPane, PanelIcon, chapterDisplay, DICT_ZH, DICT_EN, formatNumber, normalizeKey } = context.__test

function translator(dict) {
  return (key, params) => {
    let value = dict[key]
    if (value === undefined) throw new Error(`missing locale key ${key}`)
    if (params) value = value.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
    return value
  }
}
const t = translator(DICT_ZH)
const te = translator(DICT_EN)

// Pure helpers
assert.equal(chapterDisplay(t, 1, '第一章 初到雾港'), '目录单元 1 · 第一章 初到雾港')
assert.equal(chapterDisplay(t, 1, '初到雾港'), '目录单元 1 · 「初到雾港」')
assert.equal(chapterDisplay(t, 2, null), '目录单元 2 · 无标题')
assert.equal(chapterDisplay(t, 9, '1', '目录单元 9 · 第1章'), '目录单元 9 · 第1章')
assert.equal(chapterDisplay(t, 9, '1'), '目录单元 9 · 第1章')
assert.equal(te('page.title'), 'EPUB character search')
assert.equal(formatNumber(1234567), '1,234,567')
assert.equal(normalizeKey('哈利·波特'), normalizeKey('哈利 波特'))

// Icons and small widgets
for (const name of ['search', 'book', 'folder', 'upload', 'sparkle', 'settings', 'refresh', 'chevronLeft', 'chevronRight', 'chevronDown', 'close', 'lock', 'people', 'info', 'check', 'warn', 'unknown']) {
  const tree = Icon({ name, size: 16 })
  assert.equal(tree.type, 'svg')
  assert.equal(tree.props.width, 16)
  assert.equal(tree.props['aria-hidden'], true)
}
assert.equal(PanelIcon({ size: 18 }).props.width, 18)
assert.equal(ProgressBar({ label: 'x' }).props.role, 'progressbar')
const notice = NoticeBanner({ notice: { kind: 'error', text: '失败' }, onDismiss() {}, t })
assert.equal(notice.props.role, 'alert')
assert.equal(NoticeBanner({ notice: null, t }), null)

function findAll(node, predicate, found = []) {
  if (node === null || node === undefined || typeof node === 'string' || typeof node === 'number') return found
  if (Array.isArray(node)) {
    for (const child of node) findAll(child, predicate, found)
    return found
  }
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
function renderWithHooks(fn, props) {
  hookIndex = 0
  refs.length = 0
  effects.length = 0
  return fn(props)
}

// HitCard status rendering
const hit = {
  id: 'hit-0-10-12', order: 1, first: true, term: '哈利', chapterIndex: 0, chapterNumber: 1,
  chapterTitle: '第一章 初到雾港', start: 10, end: 12, chapterChar: 11, chapterLength: 500, globalChar: 11,
  preview: { before: '清晨的雾还没散，', match: '哈利', after: '提着皮箱走下码头。', beforeTruncated: false, afterTruncated: true },
}
const baseProps = { hit, active: false, showAliasTerm: false, matchedProfile: null, analysis: { status: 'idle' }, onOpen() {}, onAnalyze() {}, onViewProfile() {}, t }
const isProgress = (n) => n.props.className === 'epubx-progress' || n.type === ProgressBar || (typeof n.type === 'function' && n.type.name === 'ProgressBar')
const idleTree = HitCard(baseProps)
assert.ok(collectText(idleTree).includes('首次出现'))
assert.ok(collectText(idleTree).includes('清晨的雾还没散，'))
assert.equal(findAll(idleTree, isProgress).length, 0)
assert.equal(findAll(idleTree, (n) => n.props.className === 'epubx-analysis-state').length, 0)
const runningTree = HitCard({ ...baseProps, analysis: { status: 'running' } })
assert.equal(findAll(runningTree, isProgress).length, 1)
assert.equal(findAll(runningTree, (n) => n.props.role === 'status').length, 1)
const profile = {
  id: 'character-abc', name: '哈利·波特', aliases: ['哈利', '小哈'],
  identity: { summary: '雾港的少年。', evidence: ['他今年十一岁'] },
  appearance: { summary: '额前有伤疤。', evidence: ['额前有一道细细的伤疤'] },
  clothing: null, personality: null, relationships: [{ target: '霍勒斯·格雷', relation: '监护人的老朋友', evidence: ['格雷先生是校长'] }],
  analysis: {
    provider: 'mock', model: 'mock-model', analyzedAt: '2026-12-19T10:00:00.000Z',
    evidenceScope: { mode: 'full', bookChars: 1234, evidenceChars: 1234, excerptCount: 2, includedChapters: [1, 2] },
  },
}
const doneTree = HitCard({ ...baseProps, matchedProfile: profile, analysis: { status: 'done', profile } })
assert.equal(findAll(doneTree, isProgress).length, 0, 'completed analysis keeps no progress bar')
assert.ok(collectText(doneTree).includes('已保存人物档案：哈利·波特'))
assert.ok(collectText(doneTree).includes('重新 AI 分析'))
assert.ok(collectText(doneTree).includes('查看档案'))
const errorTree = HitCard({ ...baseProps, analysis: { status: 'error', error: { code: 'AI_EMPTY', message: '' } } })
assert.equal(findAll(errorTree, isProgress).length, 0, 'failed analysis keeps no progress bar')
assert.ok(collectText(errorTree).includes('AI 分析失败'))
assert.equal(findAll(errorTree, (n) => n.props.role === 'alert').length, 1)
const aliasTree = HitCard({ ...baseProps, hit: { ...hit, term: '哈利·波特' }, showAliasTerm: true })
assert.ok(collectText(aliasTree).includes('匹配称谓：哈利·波特'))
assert.equal(findAll(aliasTree, isProgress).length, 0)

// ProfileCard expanded and collapsed, with full and missing fields.
const expandedTree = ProfileCard({ profile, expanded: true, onToggle() {}, onSearch() {}, t })
const expandedText = collectText(expandedTree)
for (const label of ['身份', '外貌', '衣着', '性格', '关系', '原文未明确提及', '霍勒斯·格雷', '依据：全书正文', 'mock / mock-model']) {
  assert.ok(expandedText.includes(label), `expanded profile includes ${label}`)
}
assert.ok(expandedTree.props.className === 'epubx-profile')
const collapsedTree = ProfileCard({ profile, expanded: false, onToggle() {}, onSearch() {}, t })
assert.ok(!collectText(collapsedTree).includes('原文未明确提及'))
const filterCalls = []
const searchCalls = []
const clickableProfile = ProfileCard({ profile, expanded: false, onToggle() {}, onSearch: (term) => searchCalls.push(term), onFilter: (term) => filterCalls.push(term), t })
findAll(clickableProfile, (n) => n.type === 'button' && n.props.className === 'epubx-profile-name-btn')[0].props.onClick()
assert.deepEqual(filterCalls, ['哈利·波特'], 'clicking the name filters profiles in place')
const aliasButtons = findAll(clickableProfile, (n) => n.type === 'button' && n.props.className === 'epubx-chip-btn')
assert.equal(aliasButtons.length, 2)
aliasButtons[0].props.onClick()
assert.deepEqual(filterCalls, ['哈利·波特', '哈利'], 'clicking an alias filters profiles in place')
assert.deepEqual(searchCalls, [], 'name and alias clicks do not start global search')
const sourceSearchButton = findAll(clickableProfile, (n) => n.type === 'button' && n.props.className === 'epubx-btn epubx-btn-sm')[0]
assert.ok(collectText(sourceSearchButton).includes('在人物检索中查原文'))
sourceSearchButton.props.onClick()
assert.deepEqual(searchCalls, ['哈利·波特'], 'only the explicit original-text button starts book search')
const excerptProfile = { ...profile, analysis: { ...profile.analysis, evidenceScope: { mode: 'excerpts', bookChars: 5000, evidenceChars: 1500, excerptCount: 3 } } }
assert.ok(collectText(ProfileCard({ profile: excerptProfile, expanded: true, onToggle() {}, onSearch() {}, t })).includes('3 段原文节选'))

// ReaderPane states. Hooks are stubbed through renderWithHooks.
const chapters = [
  { index: 0, number: 1, title: '第一章 初到雾港', charCount: 100, globalStart: 0 },
  { index: 1, number: 2, title: null, charCount: 100, globalStart: 100 },
]
const reader = { index: 0, number: 1, title: '第一章 初到雾港', text: '清晨的雾还没散，哈利·波特提着皮箱。', charCount: 400, chapterCount: 2 }
const readerProps = { book: { title: '测试之书' }, chapters, reader, loading: false, error: null, bookError: null, highlight: { hitId: 'h1', chapterIndex: 0, start: 8, end: 10 }, markRef: { current: null }, onSelectChapter() {}, onRetryChapter() {}, onRetryBook() {}, t }
const readerTree = renderWithHooks(ReaderPane, readerProps)
const marks = findAll(readerTree, (n) => n.type === 'mark')
assert.equal(marks.length, 1)
assert.equal(marks[0].props.className, 'epubx-hl')
assert.equal(marks[0].children, reader.text.slice(8, 10))
assert.ok(collectText(readerTree).includes('已高亮定位：第 9 字'))
assert.ok(collectText(readerTree).includes('第一章 初到雾港'))
const loadingTree = renderWithHooks(ReaderPane, { ...readerProps, reader: null, loading: true })
assert.ok(collectText(loadingTree).includes('正在读取章节…'))
const errTree = renderWithHooks(ReaderPane, { ...readerProps, reader: null, error: { error: { code: 'CHAPTER_MISSING', message: '' }, chapterIndex: 0 } })
assert.ok(collectText(errTree).includes('章节文本缺失'))
assert.equal(findAll(errTree, (n) => n.props.role === 'alert').length, 1)
const emptyTree = renderWithHooks(ReaderPane, { ...readerProps, book: null, chapters: [], reader: null })
assert.ok(collectText(emptyTree).includes('在页内阅读'))
const secondChapterTree = renderWithHooks(ReaderPane, { ...readerProps, reader: { ...reader, index: 1, number: 2, title: null } })
assert.ok(collectText(secondChapterTree).includes('目录单元 2 · 无标题'))
assert.equal(findAll(secondChapterTree, (n) => n.type === 'mark').length, 0, 'no highlight is drawn in another chapter')

// LocateHitCard: exact passage and approximate-match badge, including long-passage truncation.
assert.equal(locateMatchText('短句'), '短句')
assert.ok(locateMatchText('甲'.repeat(200)).includes(' … '))
const locateProps = {
  hit: {
    id: 'loc-1-12-178', order: 1, chapterIndex: 1, chapterNumber: 2, chapterTitle: '钟楼下的约定',
    start: 12, end: 178, chapterChar: 13, globalChar: 353,
    preview: { before: '傍晚的钟声里，', match: '她沿着石阶走进钟楼，看见哈利正把一封折好的信塞进铜铃下面。', after: '风从窗缝里吹进来。', beforeTruncated: false, afterTruncated: true },
  },
  active: true, onOpen() {}, t,
}
const locateTree = LocateHitCard(locateProps)
const locateText = collectText(locateTree)
for (const label of ['钟楼下的约定', '傍晚的钟声里', '她沿着石阶走进钟楼', '近似']) {
  if (label === '近似') assert.ok(!locateText.includes(label), 'exact passage has no approximate badge')
  else assert.ok(locateText.includes(label), `locate card includes ${label}`)
}
assert.ok(locateText.includes('…'), 'afterTruncated marker is rendered')
assert.equal(findAll(locateTree, (n) => n.props['aria-current'] === 'location').length, 1)
const approxLocateTree = LocateHitCard({ ...locateProps, hit: { ...locateProps.hit, coverage: 92 } })
assert.ok(collectText(approxLocateTree).includes('近似 92%'))

console.log('client component tree checks passed:', { icons: 17, profiles: 2, readerStates: 5 })
