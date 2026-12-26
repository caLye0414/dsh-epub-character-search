// Executes EpubSearchPage's render logic with stubbed hooks to catch missing
// variables or bad prop shapes in the main page. This is not browser/DOM
// verification; the installed page is exercised separately by the caller.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const src = (name) => readFileSync(path.join(root, 'src/client', name), 'utf8')

let overrides = []
let hookIndex = 0
const initialValues = []
const refs = []
const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children }
  },
  useState(initial) {
    const index = hookIndex++
    const fallback = typeof initial === 'function' ? initial() : initial
    initialValues[index] = fallback
    const selected = index < overrides.length && overrides[index] !== undefined ? overrides[index] : fallback
    return [selected, () => {}]
  },
  useRef(initial) {
    const index = hookIndex++
    if (refs[index] === undefined) refs[index] = { current: initial }
    return refs[index]
  },
  useMemo(fn) { hookIndex += 1; return fn() },
  useEffect() { hookIndex += 1 },
}
const context = {
  React: fakeReact, h: fakeReact.createElement, console, CLIENT_STYLES: '',
  window: { requestAnimationFrame() { return 1 }, cancelAnimationFrame() {}, matchMedia() { return { matches: false } } },
  globalThis: null,
}
context.globalThis = context
vm.createContext(context)
vm.runInContext(
  [src('locales.js'), src('core.js'), src('components.js'), src('app.js'),
    'this.__test = { EpubSearchPage, HitCard, ProfileCard, NoticeBanner, DICT_ZH, DICT_EN, profileMatchesArchive, profileArchiveTexts, normalizeKey, ANALYSIS_JOB_POLL_MS, ANALYSIS_JOB_LOST_GRACE_MS, mergeAnalysisJobs, reconcileAnalysisJobs, analysisJobMatchesQuery, latestAnalysisJob, analysisStateForQuery, mergeProfileIntoSavedList, mergeSavedProfiles, mergeProfilesForBook, savedProfilesForBook, preferredBookId, normalizeDismissedAnalysisJobs, readStoredDismissedAnalysisJobs, storeDismissedAnalysisJobs };'].join('\n'),
  context,
)
const {
  EpubSearchPage, profileMatchesArchive, profileArchiveTexts, normalizeKey,
  ANALYSIS_JOB_POLL_MS, ANALYSIS_JOB_LOST_GRACE_MS, mergeAnalysisJobs, reconcileAnalysisJobs, analysisJobMatchesQuery, latestAnalysisJob,
  analysisStateForQuery, mergeProfileIntoSavedList, mergeSavedProfiles,
  mergeProfilesForBook, savedProfilesForBook, preferredBookId,
  normalizeDismissedAnalysisJobs, readStoredDismissedAnalysisJobs, storeDismissedAnalysisJobs,
} = context.__test
const t = (key, params) => {
  let value = context.__test.DICT_ZH[key]
  if (value === undefined) throw new Error(`missing key ${key}`)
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

// 1. Initial boot state.
overrides = []
hookIndex = 0
const bootTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.ok(collectText(bootTree).includes('正在读取本地书库…'))
assert.equal(findAll(bootTree, (n) => n.props.role === 'progressbar' || n.type?.name === 'ProgressBar').length, 1)
assert.ok(!collectText(bootTree).includes('书库设置'))
const initial = [...initialValues]
assert.equal(initial.length, 40, 'state hook count')
assert.equal(hookIndex, 58, '40 states + 10 refs + memo + 7 effects')
assert.equal(initial[34], '', 'locate input starts empty')
assert.equal(initial[38], 500, 'wider default side panel')

// 2. First-run setup state.
overrides = initial.slice()
overrides[0] = { configured: false, libraryRoot: null, suggestedRoot: '/home/user/Documents/DSH EPUB 书库', rootExists: false, rootWritable: false, books: [], warnings: [] }
overrides[2] = false
overrides[5] = '/home/user/Documents/DSH EPUB 书库'
hookIndex = 0
const setupTree = EpubSearchPage({ t, pickDirectory: async () => null })
const setupText = collectText(setupTree)
assert.ok(setupText.includes('设置书库根目录'))
assert.ok(setupText.includes('保存并进入书库'))
assert.ok(!setupText.includes('导入 EPUB'))
assert.equal(findAll(setupTree, (n) => n.type === 'input').length, 1)

// 3. Configured workspace with a book, search hits, done analysis, profiles and reader highlight.
const bookSummary = {
  id: 'book-1', title: '测试之书：雾港来信', authors: ['测试作者'], language: 'zh-CN', publisher: '示例出版社', date: '2026',
  chapterCount: 2, charCount: 620, addedAt: '2026-12-19T10:00:00.000Z', updatedAt: '2026-12-19T10:00:00.000Z',
  indexStatus: 'ready', indexBuiltAt: '2026-12-19T10:00:00.000Z', epubHash: 'a'.repeat(64), sourceFilename: 'sample.epub', profileCount: 1,
}
const chapters = [
  { index: 0, number: 1, title: '第一章 初到雾港', charCount: 340, globalStart: 0 },
  { index: 1, number: 2, title: '第二章 钟楼下的约定', charCount: 280, globalStart: 340 },
]
const profile = {
  id: 'character-abc', name: '哈利·波特', aliases: ['哈利', '小哈'],
  identity: { summary: '雾港的少年。', evidence: ['他今年十一岁'] },
  appearance: { summary: '额前有伤疤。', evidence: ['额前有一道细细的伤疤'] },
  clothing: { summary: '灰色羊毛外套。', evidence: ['他换了一件灰色羊毛外套'] },
  personality: { summary: '腼腆却固执。', evidence: ['他性格有些腼腆，却十分固执'] },
  relationships: [{ target: '霍勒斯·格雷', relation: '监护人的老朋友', evidence: ['格雷先生是雾港中学的校长'] }],
  analyzedFrom: ['哈利'], bookTitle: '测试之书：雾港来信',
  createdAt: '2026-12-19T10:00:00.000Z', updatedAt: '2026-12-19T10:05:00.000Z',
  analysis: { provider: 'mock', model: 'mock-model', analyzedAt: '2026-12-19T10:05:00.000Z', evidenceScope: { mode: 'full', totalChapters: 2, includedChapters: [1, 2], totalOccurrences: 7, excerptCount: 2, evidenceChars: 620, bookChars: 620, contextWindowTokens: 128000 } },
}
// Saved-profile substring search: one character, two characters, aliases, and archived fields.
assert.ok(profileArchiveTexts(profile).includes('小哈'), 'aliases are part of the searchable archive text')
for (const query of ['哈', '哈利', '小哈', '利', '伤疤', '腼腆', '霍勒斯', '灰']) {
  assert.equal(profileMatchesArchive(profile, query), true, `profile search matches ${query}`)
}
for (const query of ['张', '哈 利 波 特', '不存在的内容']) {
  assert.equal(profileMatchesArchive(profile, query), query === '哈 利 波 特', `profile search rejects or normalizes ${query}`)
}
assert.equal(normalizeKey(' 小 哈 '), '小哈')
assert.equal(profileMatchesArchive(profile, '   '), true, 'blank queries do not filter')

const hit = {
  id: 'hit-0-21-23', order: 1, first: true, term: '哈利', chapterIndex: 0, chapterNumber: 1, chapterTitle: '第一章 初到雾港',
  start: 21, end: 23, chapterChar: 22, chapterLength: 340, globalChar: 22,
  preview: { before: '清晨的雾还没散，', match: '哈利', after: '·波特提着一只旧皮箱走下码头。', beforeTruncated: false, afterTruncated: false },
}
const hits = [hit, { ...hit, id: 'hit-0-45-47', order: 2, first: false, start: 45, end: 47, chapterChar: 46, globalChar: 46, term: '哈利·波特', preview: { before: '码头边卖鱼的老妇人抬起头，喊道：“', match: '哈利', after: '，慢些走！”', beforeTruncated: false, afterTruncated: false } }]
const readerText = '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头。他今年十一岁，瘦小，额前有一道细细的伤疤。'
const doneAnalysisJob = {
  id: 'analysis-done-1', bookId: 'book-1', bookTitle: bookSummary.title, query: '小哈', profileId: profile.id,
  status: 'done', startedAt: '2026-12-19T10:04:00.000Z', finishedAt: '2026-12-19T10:05:00.000Z',
  profile, evidenceScope: null, error: null,
}
const base = initial.slice()
base[0] = { configured: true, libraryRoot: '/tmp/epubx-library', suggestedRoot: '', rootExists: true, rootWritable: true, books: [bookSummary], warnings: [] }
base[2] = false
base[5] = '/tmp/epubx-library'
base[10] = 'book-1'
base[11] = { book: bookSummary, chapters, index: { status: 'ready', builtAt: bookSummary.indexBuiltAt, stats: { chapters: 2, chars: 620 } } }
base[14] = { 'book-1': [profile] }
base[17] = []
base[20] = '小哈'
base[21] = '小哈'
base[22] = {
  query: '小哈', normalizedQuery: '小哈', terms: ['小哈', '哈利·波特', '哈利'],
  matchedProfiles: [{ id: profile.id, name: profile.name, aliases: profile.aliases }],
  total: 7, limit: 10, truncated: false, hits,
}
base[25] = hit.id
base[26] = { hitId: hit.id, chapterIndex: 0, start: 21, end: 23 }
base[27] = { index: 0, number: 1, title: '第一章 初到雾港', text: readerText, charCount: readerText.length, chapterCount: 2 }
base[30] = [doneAnalysisJob]
overrides = base
hookIndex = 0
const workspaceTree = EpubSearchPage({ t, pickDirectory: async () => null })
const workspaceText = collectText(workspaceTree)
for (const expected of ['EPUB 人物检索', '本地索引', '测试之书：雾港来信', '测试作者', '人物检索', '已分析人物', '原文定位', '只查询本地索引，不调用 AI', '共找到 7 次命中', '已匹配已分析人物“哈利·波特”', '按书名归类', '每本书一个文件夹']) {
  assert.ok(workspaceText.includes(expected), `workspace render includes ${expected}`)
}
assert.ok(!workspaceText.includes('正在导入 EPUB'))
assert.equal(findAll(workspaceTree, (n) => n.type === 'select').length, 1, 'main-level book selector (reader chapter selector is inside ReaderPane)')
assert.equal(findAll(workspaceTree, (n) => n.type === 'style').length, 1)
assert.equal(findAll(workspaceTree, (n) => n.type?.name === 'HitCard').length, 2)
assert.equal(findAll(workspaceTree, (n) => n.type?.name === 'ReaderPane').length, 1)
assert.equal(findAll(workspaceTree, (n) => n.type?.name === 'ProfileCard').length, 1)
const readerElement = findAll(workspaceTree, (n) => n.type?.name === 'ReaderPane')[0]
assert.equal(readerElement.props.reader.text, readerText)
assert.equal(readerElement.props.highlight.start, 21)
const hitElements = findAll(workspaceTree, (n) => n.type?.name === 'HitCard')
assert.equal(hitElements[0].props.matchedProfile.id, profile.id)
assert.equal(hitElements[0].props.analysis.status, 'done')
assert.equal(hitElements[0].props.showAliasTerm, true)
assert.equal(hitElements[1].props.showAliasTerm, true)
assert.ok(findAll(workspaceTree, (n) => n.props.id === 'epubx-query').length === 1)
assert.equal(findAll(workspaceTree, (n) => n.props.id === 'epubx-panel-profiles' && n.props.hidden === true).length, 1)
assert.equal(findAll(workspaceTree, (n) => n.props.id === 'epubx-panel-locate' && n.props.hidden === true).length, 1, 'locate tab exists and is hidden while searching characters')
assert.equal(findAll(workspaceTree, (n) => n.props.role === 'tab').length, 3, 'three tabs including 原文定位')
const workspaceElement = findAll(workspaceTree, (n) => n.props.className === 'epubx-workspace')[0]
assert.equal(workspaceElement.props.style['--epubx-side-width'], '500px', 'wider default side panel is passed to CSS')
const splitter = findAll(workspaceTree, (n) => n.props.role === 'separator')[0]
assert.ok(splitter, 'resizable splitter exists')
assert.equal(splitter.props['aria-valuenow'], 500)
assert.equal(splitter.props.tabIndex, 0, 'splitter is keyboard focusable')
assert.equal(typeof splitter.props.onPointerMove, 'function')
assert.equal(typeof splitter.props.onKeyDown, 'function')
assert.equal(typeof splitter.props.onDoubleClick, 'function')
assert.ok(workspaceText.includes('聊天阅读记忆'))
assert.ok(workspaceText.includes('还没有设置聊天当前书籍'))
assert.ok(!workspaceText.includes('后台分析'), 'no background strip while the only job is the character on screen')

// 3a. Background analysis helpers: jobs are matched per character and merged
// monotonically so a late running snapshot can never undo a finished one.
assert.equal(ANALYSIS_JOB_POLL_MS, 900)
assert.equal(analysisStateForQuery([doneAnalysisJob], 'book-1', '小哈', [profile]).status, 'done')
assert.equal(analysisStateForQuery([doneAnalysisJob], 'book-1', '哈利·波特', [profile]).status, 'done', 'a completed job matches the saved profile name')
assert.equal(analysisStateForQuery([doneAnalysisJob], 'book-1', '小哈', [profile]).profile.name, '哈利·波特')
assert.equal(analysisStateForQuery([doneAnalysisJob], 'book-1', '不存在', [profile]).status, 'idle')
assert.equal(analysisStateForQuery([doneAnalysisJob], 'book-2', '小哈', [profile]).status, 'idle', 'jobs are scoped to their book')
const runningZhang = {
  id: 'analysis-run-zhang', bookId: 'book-1', bookTitle: bookSummary.title, query: '张三', profileId: null,
  status: 'running', startedAt: '2026-12-19T10:06:00.000Z', finishedAt: null, profile: null, evidenceScope: null, error: null,
}
const runningAlias = { ...runningZhang, id: 'analysis-run-alias', query: '小哈', profileId: profile.id, startedAt: '2026-12-19T10:07:00.000Z' }
assert.equal(analysisStateForQuery([doneAnalysisJob, runningZhang], 'book-1', '小哈', [profile]).status, 'done')
assert.equal(analysisStateForQuery([doneAnalysisJob, runningAlias], 'book-1', '小哈', [profile]).status, 'running', 'the newest job for the character wins')
assert.equal(analysisJobMatchesQuery(runningAlias, '哈利·波特', [profile]), true, 'a job started for a saved profile answers to its name and aliases')
assert.equal(latestAnalysisJob([doneAnalysisJob, runningAlias], 'book-1', '小哈', [profile]).id, runningAlias.id)
const errorJob = { ...runningZhang, id: 'analysis-error', query: '哈利', status: 'error', error: { code: 'AI_FAILED', message: 'boom' }, finishedAt: '2026-12-19T10:08:00.000Z' }
const errorAnalysis = analysisStateForQuery([errorJob], 'book-1', '哈利', [profile])
assert.equal(errorAnalysis.error.code, 'AI_FAILED')
assert.equal(errorAnalysis.error.message, 'boom')

const mergedDown = mergeAnalysisJobs([doneAnalysisJob], [{ ...doneAnalysisJob, status: 'running' }])
assert.equal(mergedDown.find((job) => job.id === doneAnalysisJob.id).status, 'done', 'a stale running snapshot cannot undo a terminal one')
const mergedUp = mergeAnalysisJobs([runningZhang], [{ ...runningZhang, status: 'done', profile, finishedAt: '2026-12-19T10:09:00.000Z' }])
assert.equal(mergedUp.find((job) => job.id === runningZhang.id).status, 'done')
assert.equal(mergeAnalysisJobs([runningZhang], [errorJob]).some((job) => job.id === runningZhang.id), true, 'jobs absent from a partial response are kept')
assert.equal(Array.from(mergeAnalysisJobs([runningZhang], []), (job) => job.id).join(','), runningZhang.id)
assert.equal(ANALYSIS_JOB_LOST_GRACE_MS, 3000)
const nowMs = Date.parse('2026-12-20T16:00:00.000Z')
const freshRunning = { ...runningZhang, id: 'analysis-fresh', startedAt: new Date(nowMs - 1000).toISOString() }
const staleRunning = { ...runningZhang, id: 'analysis-stale', startedAt: new Date(nowMs - 5000).toISOString() }
assert.equal(reconcileAnalysisJobs([freshRunning], [], nowMs)[0].status, 'running', 'a just-started job is not declared lost during the grace window')
const lostJob = reconcileAnalysisJobs([staleRunning], [], nowMs)[0]
assert.equal(lostJob.status, 'error')
assert.equal(lostJob.error.code, 'ANALYSIS_JOB_LOST')
assert.equal(staleRunning.status, 'running', 'reconciliation never mutates the previous job object')
assert.equal(reconcileAnalysisJobs([staleRunning], [{ ...staleRunning }], nowMs)[0].status, 'running', 'a job present in the status snapshot is left alone')
assert.equal(reconcileAnalysisJobs([staleRunning], [{ ...staleRunning, status: 'done', profile }], nowMs)[0].status, 'done')
assert.equal(reconcileAnalysisJobs([doneAnalysisJob], [], nowMs)[0].status, 'done', 'already-finished local jobs are kept as history')
const refreshedProfile = { ...profile, updatedAt: '2026-12-19T10:09:00.000Z', identity: { summary: '新摘要', evidence: ['他今年十一岁'] } }
const mergedProfiles = mergeProfileIntoSavedList([profile], refreshedProfile)
assert.equal(mergedProfiles.length, 1)
assert.equal(mergedProfiles[0].identity.summary, '新摘要', 'a finished job replaces the saved profile in place')
assert.equal(profile.identity.summary, '雾港的少年。', 'merging never mutates the previous profile object')
const staleList = mergeSavedProfiles([refreshedProfile], [profile])
assert.equal(staleList.length, 1)
assert.equal(staleList[0].identity.summary, '新摘要', 'a stale whole-list response cannot hide the profile merged from a finished job')
const newerIncoming = { ...profile, updatedAt: '2026-12-20T10:00:00.000Z', identity: { summary: '更新', evidence: ['他今年十一岁'] } }
assert.equal(mergeSavedProfiles([refreshedProfile], [newerIncoming])[0].identity.summary, '更新', 'a newer profile from the server wins')
assert.equal(mergeSavedProfiles([], [profile, refreshedProfile]).length, 1, 'duplicate ids collapse to the newer profile')
const otherBookProfile = { ...profile, id: 'character-other-book', name: '另一册的人物', aliases: ['另一册'], analyzedFrom: ['另一册'] }
const profilesAfterFirstBook = mergeProfilesForBook({}, 'book-1', [profile])
assert.deepEqual(Object.keys(profilesAfterFirstBook), ['book-1'])
const profilesAfterSecondBook = mergeProfilesForBook(profilesAfterFirstBook, 'book-2', [otherBookProfile])
assert.deepEqual(Object.keys(profilesAfterSecondBook).sort(), ['book-1', 'book-2'], 'each book keeps its own archive bucket')
assert.equal(savedProfilesForBook(profilesAfterSecondBook, 'book-1').map((item) => item.name).join(','), '哈利·波特')
assert.equal(savedProfilesForBook(profilesAfterSecondBook, 'book-2').map((item) => item.name).join(','), '另一册的人物')
assert.equal(savedProfilesForBook(profilesAfterSecondBook, 'book-3').length, 0, 'an unopened book has no borrowed profiles')
assert.equal(savedProfilesForBook(profilesAfterSecondBook, null).length, 0, 'no selected book means no profiles')
assert.equal(profilesAfterFirstBook['book-1'].map((item) => item.id).join(','), profile.id, 'merging another book never mutates the first bucket')
assert.equal(profilesAfterFirstBook['book-2'], undefined)
const sameIdInOtherBook = mergeProfilesForBook(profilesAfterSecondBook, 'book-2', [{ ...otherBookProfile, updatedAt: '2026-12-21T10:00:00.000Z' }])
assert.equal(savedProfilesForBook(sameIdInOtherBook, 'book-2')[0].updatedAt, '2026-12-21T10:00:00.000Z')
assert.equal(savedProfilesForBook(sameIdInOtherBook, 'book-1')[0].updatedAt, profile.updatedAt, 'same profile ids in different books never overwrite each other')
assert.equal(preferredBookId({ books: [{ id: 'book-1' }, { id: 'book-2' }], readingContext: { activeBook: { id: 'book-2', title: '第二册' }, activeBookId: 'book-2' } }), 'book-2', 'opening the page starts from the saved chat book even when it is not listed first')
assert.equal(preferredBookId({ books: [{ id: 'book-1' }, { id: 'book-2' }], readingContext: { activeBook: { id: 'deleted-book' }, activeBookId: 'deleted-book' } }), 'book-1', 'a stale chat book falls back to the first book')
assert.equal(preferredBookId({ books: [{ id: 'book-1' }], readingContext: { activeBook: null, activeBookId: null } }), 'book-1', 'without a saved chat book the first book is opened')
assert.equal(preferredBookId({ books: [], readingContext: {} }), null)

const noticeStorage = new Map()
context.window.sessionStorage = {
  getItem: (key) => (noticeStorage.has(key) ? noticeStorage.get(key) : null),
  setItem: (key, value) => { noticeStorage.set(key, String(value)) },
}
storeDismissedAnalysisJobs({ 'analysis-old': true, 'analysis-off': false })
assert.equal(readStoredDismissedAnalysisJobs()['analysis-old'], true, 'dismissed analysis notices survive a remount in this tab')
assert.equal(readStoredDismissedAnalysisJobs()['analysis-off'], undefined)
assert.equal(Object.keys(normalizeDismissedAnalysisJobs(null)).length, 0)
assert.equal(Object.keys(normalizeDismissedAnalysisJobs('bad')).length, 0)

// 3b. Persistent chat reading memory card: saved active book, chapter limit, controls.
const activeContext = {
  activeBookId: 'book-1', explicit: true, progressChapter: 1,
  activeBook: { id: 'book-1', title: bookSummary.title, chapterCount: 2 },
  books: [{ id: 'book-1', title: bookSummary.title, chapterCount: 2, progressChapter: 1, active: true }],
}
const contextState = base.slice()
contextState[0] = { ...base[0], readingContext: activeContext }
overrides = contextState
hookIndex = 0
const contextTree = EpubSearchPage({ t, pickDirectory: async () => null })
const contextText = collectText(contextTree)
for (const expected of ['聊天阅读记忆', '仅到目录单元 1', '已读到目录单元 1 / 2', '聊天原文检索只返回目录单元 1–1', '已设为当前聊天书', '人物档案不受进度限制', '更新进度：读到目录单元', '填目录单元序号', '保存进度', '清除进度限制']) {
  assert.ok(contextText.includes(expected), `context card includes ${expected}`)
}
const progressInput = findAll(contextTree, (n) => n.props.id === 'epubx-progress-chapter')[0]
assert.ok(progressInput, 'chapter progress input exists')
assert.equal(progressInput.props.type, 'number')
assert.equal(progressInput.props.defaultValue, 1)
assert.equal(progressInput.props.max, 2)
const rememberButton = findAll(contextTree, (n) => n.type === 'button' && collectText(n).includes('已设为当前聊天书'))[0]
assert.equal(rememberButton.props.disabled, true, 'already remembered book button is disabled')

const labelledContextState = contextState.slice()
labelledContextState[0] = {
  ...base[0],
  readingContext: {
    ...activeContext,
    progressChapterLabel: '目录单元 1 · 第一章 初到雾港',
    activeBook: { ...activeContext.activeBook, progressChapterLabel: '目录单元 1 · 第一章 初到雾港' },
    books: [{ ...activeContext.books[0], progressChapterLabel: '目录单元 1 · 第一章 初到雾港' }],
  },
}
overrides = labelledContextState
hookIndex = 0
const labelledContextText = collectText(EpubSearchPage({ t, pickDirectory: async () => null }))
for (const expected of ['仅到目录单元 1 · 第一章 初到雾港', '已读到目录单元 1 · 第一章 初到雾港（共 2 个目录单元）', '聊天原文检索只返回目录单元 1–1']) {
  assert.ok(labelledContextText.includes(expected), `labelled progress card includes ${expected}`)
}

const implicitContextState = contextState.slice()
implicitContextState[0] = { ...contextState[0], readingContext: { ...activeContext, explicit: false, progressChapter: null } }
overrides = implicitContextState
hookIndex = 0
const implicitTree = EpubSearchPage({ t, pickDirectory: async () => null })
const implicitText = collectText(implicitTree)
assert.ok(implicitText.includes('可查全书'))
assert.ok(implicitText.includes('尚未设置阅读进度，聊天可查全书原文与人物档案'))
const implicitRememberButton = findAll(implicitTree, (n) => n.type === 'button' && collectText(n).includes('设为当前聊天书'))[0]
assert.ok(implicitRememberButton, 'single-book implicit context can be explicitly remembered')
assert.notEqual(implicitRememberButton.props.disabled, true)

// 4. Profiles tab, profiles expanded, empty search result, index error state.
const profilesState = base.slice()
profilesState[18] = 'profiles' // activeTab
profilesState[22] = null // results
profilesState[21] = '' // submittedQuery
profilesState[20] = '' // query
profilesState[30] = [] // analysisJobs
profilesState[33] = { [profile.id]: true } // expandedProfiles
overrides = profilesState
hookIndex = 0
const profilesTree = EpubSearchPage({ t, pickDirectory: async () => null })
const profilesText = collectText(profilesTree)
assert.ok(profilesText.includes('这里只列出并搜索当前所选书籍的已保存人物档案'))
assert.ok(profilesText.includes('按书名归类'))
const profileGroup = findAll(profilesTree, (n) => n.props.className === 'epubx-profile-book')[0]
assert.ok(profileGroup, 'profiles tab shows a book group heading')
assert.ok(collectText(profileGroup).includes('《测试之书：雾港来信》'), 'heading names the selected book by title')
assert.ok(collectText(profileGroup).includes('1 位已分析人物'), 'heading shows this book’s profile count')
assert.equal(profileGroup.props['aria-label'], '《测试之书：雾港来信》的人物档案')
const profileElements = findAll(profilesTree, (n) => n.type?.name === 'ProfileCard')
assert.equal(profileElements.length, 1)
assert.equal(profileElements[0].props.expanded, true)
assert.equal(profileElements[0].props.profile.name, '哈利·波特')
assert.equal(findAll(profilesTree, (n) => n.props.id === 'epubx-panel-profiles' && n.props.hidden === false).length, 1)
assert.equal(findAll(profilesTree, (n) => n.props.id === 'epubx-panel-search' && n.props.hidden === true).length, 1)

// 4a. Profile-only filter: one/two characters, aliases, archived fields; never switches to global search.
const secondProfile = {
  ...profile,
  id: 'character-zhang', name: '张三', aliases: ['三哥', '阿三'], analyzedFrom: ['三哥'],
  identity: { summary: '钟楼的守夜人。', evidence: ['他嘴角有颗痣'] },
  appearance: { summary: '个子很高。', evidence: ['他个子很高'] },
  clothing: { summary: '常穿一件黑色斗篷。', evidence: ['他总是穿一件黑色斗篷'] },
  personality: null,
  relationships: [],
}
const filterBase = profilesState.slice()
filterBase[14] = { 'book-1': [profile, secondProfile] }
filterBase[19] = '' // profileQuery
function renderProfileFilter(query) {
  const state = filterBase.slice()
  state[19] = query
  overrides = state
  hookIndex = 0
  const tree = EpubSearchPage({ t, pickDirectory: async () => null })
  return { tree, text: collectText(tree), cards: findAll(tree, (n) => n.type?.name === 'ProfileCard') }
}

for (const [query, expectedName] of [['哈', '哈利·波特'], ['哈利', '哈利·波特'], ['小哈', '哈利·波特'], ['三哥', '张三'], ['张', '张三'], ['痣', '张三'], ['守夜人', '张三'], ['斗篷', '张三']]) {
  const result = renderProfileFilter(query)
  assert.equal(result.cards.length, 1, `“${query}” filters to exactly one saved profile`)
  assert.equal(result.cards[0].props.profile.name, expectedName, `“${query}” matches the right profile`)
  assert.equal(findAll(result.tree, (n) => n.props.id === 'epubx-panel-profiles' && n.props.hidden === false).length, 1, 'stays on 已分析人物 tab')
  assert.equal(findAll(result.tree, (n) => n.props.id === 'epubx-panel-search' && n.props.hidden === true).length, 1, 'does not switch to 人物检索')
  assert.ok(result.text.includes('搜索“' + query + '”：匹配到 1 位已分析人物'), 'shows filtered count without calling global search')
  assert.equal(typeof result.cards[0].props.onFilter, 'function', 'cards receive the in-tab filter handler')
  assert.equal(typeof result.cards[0].props.onSearch, 'function', 'explicit book-search shortcut remains separate')
}
const allProfiles = renderProfileFilter('')
assert.equal(allProfiles.cards.length, 2, 'blank search shows all saved profiles')
const none = renderProfileFilter('完全不存在')
assert.equal(none.cards.length, 0, 'no profile card when nothing matches')
assert.ok(none.text.includes('没有找到匹配“完全不存在”的已分析人物'))
assert.equal(findAll(none.tree, (n) => n.props.id === 'epubx-panel-profiles' && n.props.hidden === false).length, 1, 'empty filtered result stays on the profiles tab')

// 4aa. Archives are grouped by book title: cached buckets of other books never
// leak into the selected book's heading, count, cards, or filter.
const otherBookSummary = { ...bookSummary, id: 'book-2', title: '另一册：港口旧事', profileCount: 1 }
const secondBookViewState = profilesState.slice()
secondBookViewState[0] = { ...base[0], books: [bookSummary, otherBookSummary] }
secondBookViewState[10] = 'book-2'
secondBookViewState[11] = null
secondBookViewState[14] = { 'book-1': [profile], 'book-2': [otherBookProfile] }
secondBookViewState[19] = ''
overrides = secondBookViewState
hookIndex = 0
const secondBookTree = EpubSearchPage({ t, pickDirectory: async () => null })
const secondBookText = collectText(secondBookTree)
const secondBookPanelText = collectText(findAll(secondBookTree, (n) => n.props.id === 'epubx-panel-profiles')[0])
const secondBookCards = findAll(secondBookTree, (n) => n.type?.name === 'ProfileCard')
assert.equal(secondBookCards.length, 1, 'only the selected book’s profiles are listed')
assert.equal(secondBookCards[0].props.profile.name, '另一册的人物')
assert.ok(!secondBookPanelText.includes('哈利·波特'), 'profiles cached for another book never appear under this book')
assert.ok(secondBookText.includes('《另一册：港口旧事》'), 'heading follows the selected book')
const secondBookGroup = findAll(secondBookTree, (n) => n.props.className === 'epubx-profile-book')[0]
assert.ok(collectText(secondBookGroup).includes('1 位已分析人物'), 'count belongs to the selected book only')
assert.equal(collectText(findAll(secondBookTree, (n) => n.props.className === 'epubx-tab-count')[0]), '1', 'tab count is scoped to the selected book')
const secondBookFirstTab = findAll(secondBookTree, (n) => n.props.role === 'tab')[1]
assert.ok(collectText(secondBookFirstTab).includes('已分析人物'))
assert.equal(collectText(secondBookFirstTab).endsWith('1'), true)
const emptySecondBookState = secondBookViewState.slice()
emptySecondBookState[14] = { 'book-1': [profile], 'book-2': [] }
overrides = emptySecondBookState
hookIndex = 0
const emptySecondBookTree = EpubSearchPage({ t, pickDirectory: async () => null })
const emptySecondBookText = collectText(emptySecondBookTree)
const emptySecondBookPanelText = collectText(findAll(emptySecondBookTree, (n) => n.props.id === 'epubx-panel-profiles')[0])
assert.ok(emptySecondBookText.includes('《另一册：港口旧事》还没有已分析人物'), 'empty state names the selected book')
assert.ok(emptySecondBookText.includes('不会归到其他书'), 'empty state explains per-book filing')
assert.ok(!emptySecondBookPanelText.includes('哈利·波特'), 'another book’s saved profiles do not fill this book’s empty state')
assert.equal(findAll(emptySecondBookTree, (n) => n.type?.name === 'ProfileCard').length, 0)
const emptySecondBookGroup = findAll(emptySecondBookTree, (n) => n.props.className === 'epubx-profile-book')[0]
assert.ok(collectText(emptySecondBookGroup).includes('0 位已分析人物'))

// 4b. Background analysis strip while another character is being analyzed:
// the current hit card keeps its own state and the queue lists running jobs
// (for any book) plus finished/failed notices for the selected book.
const otherBookRunning = {
  ...runningZhang, id: 'analysis-run-other-book', bookId: 'book-2', bookTitle: '另一册：港口旧事', query: '老周', startedAt: '2026-12-19T10:06:30.000Z',
}
const backgroundState = base.slice()
backgroundState[30] = [doneAnalysisJob, runningZhang, otherBookRunning]
overrides = backgroundState
hookIndex = 0
const backgroundTree = EpubSearchPage({ t, pickDirectory: async () => null })
const backgroundText = collectText(backgroundTree)
assert.ok(backgroundText.includes('正在后台分析「张三」…'))
assert.ok(backgroundText.includes('《另一册：港口旧事》正在后台分析「老周」…'))
const queueElement = findAll(backgroundTree, (n) => n.props.className === 'epubx-analysis-queue')[0]
assert.ok(queueElement, 'background queue is rendered')
assert.equal(queueElement.props['data-running'], 'true')
assert.equal(findAll(queueElement, (n) => n.type?.name === 'ProgressBar').length, 2, 'one progress bar per background running job')
assert.equal(findAll(backgroundTree, (n) => n.type?.name === 'HitCard')[0].props.analysis.status, 'done', 'the current character keeps its own analysis state')
assert.ok(!collectText(queueElement).includes('小哈'), 'the character already shown on its hit card is not duplicated in the queue')

const zhangProfile = {
  ...profile, id: 'character-zhang', name: '张三', aliases: ['三哥'],
  identity: { summary: '钟楼的守夜人。', evidence: ['他今年十一岁'] },
}
const doneZhangJob = {
  ...runningZhang, id: 'analysis-done-zhang', status: 'done', profile: zhangProfile,
  startedAt: '2026-12-19T10:01:00.000Z', finishedAt: '2026-12-19T10:02:00.000Z',
  evidenceScope: { mode: 'full', totalChapters: 2, includedChapters: [1, 2], totalOccurrences: 3, excerptCount: 2, evidenceChars: 620, bookChars: 620, contextWindowTokens: 128000 },
}
const noticesState = base.slice()
noticesState[30] = [doneAnalysisJob, doneZhangJob, { ...errorJob, id: 'analysis-error-li', query: '李四', error: { code: 'AI_FAILED', message: '模型请求失败（AUTH）' } }]
overrides = noticesState
hookIndex = 0
const noticesTree = EpubSearchPage({ t, pickDirectory: async () => null })
const noticesText = collectText(noticesTree)
assert.ok(noticesText.includes('「张三」的人物档案已保存'))
assert.ok(noticesText.includes('「李四」分析失败：模型请求失败（AUTH）'))
const noticeQueue = findAll(noticesTree, (n) => n.props.className === 'epubx-analysis-queue')[0]
assert.ok(noticeQueue)
assert.equal(noticeQueue.props['data-running'], 'false')
const queueButtons = findAll(noticeQueue, (n) => n.type === 'button')
assert.equal(queueButtons.length, 3, 'one view-profile action and two dismiss actions')
const viewQueueButton = queueButtons.find((button) => collectText(button).includes('查看档案'))
assert.ok(viewQueueButton, 'finished background analysis links to its saved profile')
assert.equal(typeof viewQueueButton.props.onClick, 'function')
const dismissButtons = queueButtons.filter((button) => button.props['aria-label'] === '关闭提示')
assert.equal(dismissButtons.length, 2)
assert.ok(dismissButtons.every((button) => typeof button.props.onClick === 'function'))

const dismissedState = noticesState.slice()
dismissedState[31] = { 'analysis-done-zhang': true, 'analysis-error-li': true }
overrides = dismissedState
hookIndex = 0
const dismissedTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.equal(findAll(dismissedTree, (n) => n.props.className === 'epubx-analysis-queue').length, 0, 'dismissed notices leave no empty queue')

const currentErrorState = base.slice()
currentErrorState[30] = [{ ...doneAnalysisJob, id: 'analysis-error-current', status: 'error', profile: null, error: { code: 'AI_FAILED', message: '模型请求失败（AUTH）' } }]
overrides = currentErrorState
hookIndex = 0
const currentErrorTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.equal(findAll(currentErrorTree, (n) => n.props.className === 'epubx-analysis-queue').length, 0, 'an error for the current character is shown on its hit card only')
const currentErrorHit = findAll(currentErrorTree, (n) => n.type?.name === 'HitCard')[0]
assert.equal(currentErrorHit.props.analysis.status, 'error')
assert.equal(currentErrorHit.props.analysis.error.message, '模型请求失败（AUTH）')

// 4c. The current job is carried by the queue when its hit card is hidden
// (other tabs), and completion notices also cover another selected book.
const hiddenTabState = base.slice()
hiddenTabState[18] = 'profiles'
hiddenTabState[30] = [runningAlias]
overrides = hiddenTabState
hookIndex = 0
const hiddenTabTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.ok(collectText(hiddenTabTree).includes('正在后台分析「小哈」…'), 'the current character job is visible on another tab while its hit card is hidden')
assert.equal(findAll(hiddenTabTree, (n) => n.props.className === 'epubx-analysis-queue').length, 1)
const hiddenDoneState = base.slice()
hiddenDoneState[18] = 'locate'
overrides = hiddenDoneState
hookIndex = 0
const hiddenDoneTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.ok(collectText(hiddenDoneTree).includes('「小哈」的人物档案已保存'), 'a finished current job is also visible on another tab')

const otherBookDone = {
  ...doneAnalysisJob, id: 'analysis-other-done', bookId: 'book-2', bookTitle: '另一册：港口旧事', query: '老周',
  profile: { ...profile, id: 'character-other', name: '老周', aliases: ['老周'], analyzedFrom: ['老周'] },
  startedAt: '2026-12-19T10:03:00.000Z', finishedAt: '2026-12-19T10:04:00.000Z',
}
const crossBookState = base.slice()
crossBookState[30] = [doneAnalysisJob, otherBookDone]
overrides = crossBookState
hookIndex = 0
const crossBookTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.ok(collectText(crossBookTree).includes('《另一册：港口旧事》「老周」的人物档案已保存'), 'a finished job from another book is announced instead of vanishing')
const crossBookQueue = findAll(crossBookTree, (n) => n.props.className === 'epubx-analysis-queue')[0]
assert.ok(crossBookQueue, 'the cross-book notice is in the background queue')
const crossBookView = findAll(crossBookQueue, (n) => n.type === 'button' && collectText(n).includes('查看档案'))[0]
assert.ok(crossBookView, 'the cross-book notice can open its saved profile')
assert.equal(typeof crossBookView.props.onClick, 'function')

assert.ok(!src('app.js').includes('abortAnalysis'), 'searching, switching books or leaving never aborts analysis')
assert.ok(!src('app.js').includes('analysisAbortRef'))
assert.ok(src('app.js').includes("apiPost('analysis-status'"))
assert.ok(src('app.js').includes('setTimeout(poll, ANALYSIS_JOB_POLL_MS)'))

const errorState = base.slice()
errorState[22] = null // results
errorState[23] = false // searching
errorState[24] = { code: 'INDEX_MISSING', message: '' } // searchError
errorState[21] = '哈利' // submittedQuery
errorState[20] = '哈利' // query
overrides = errorState
hookIndex = 0
const errorTree = EpubSearchPage({ t, pickDirectory: async () => null })
const errorText = collectText(errorTree)
assert.ok(errorText.includes('本地索引缺失'))
assert.ok(errorText.includes('重建索引'))

// 4b. 原文定位 module: exact/approximate passage cards and keyword mode.
const locateHit = {
  id: 'loc-1-12-178', order: 1, chapterIndex: 1, chapterNumber: 2, chapterTitle: '钟楼下的约定',
  start: 12, end: 178, chapterChar: 13, globalChar: 353,
  preview: { before: '傍晚的钟声里，', match: '她沿着石阶走进钟楼，看见哈利正把一封折好的信塞进铜铃下面。', after: '风从窗缝里吹进来。', beforeTruncated: false, afterTruncated: false },
}
const locateState = base.slice()
locateState[18] = 'locate'
locateState[34] = locateHit.preview.match
locateState[35] = {
  query: locateHit.preview.match, mode: 'passage', approximate: false, total: 1, limit: 10, truncated: false,
  matchedProfiles: [], hits: [locateHit],
}
overrides = locateState
hookIndex = 0
const locateTree = EpubSearchPage({ t, pickDirectory: async () => null })
const locateText = collectText(locateTree)
for (const expected of ['原文定位', '已按原文定位到 1 处']) {
  assert.ok(locateText.includes(expected), `locate render includes ${expected}`)
}
const locateCards = findAll(locateTree, (n) => n.type?.name === 'LocateHitCard')
assert.equal(locateCards.length, 1)
assert.equal(locateCards[0].props.hit.chapterTitle, '钟楼下的约定')
assert.equal(typeof locateCards[0].props.onOpen, 'function')
assert.equal(findAll(locateTree, (n) => n.props.id === 'epubx-panel-locate' && n.props.hidden === false).length, 1)
assert.equal(findAll(locateTree, (n) => n.props.id === 'epubx-locate-input').length, 1)
assert.equal(findAll(locateTree, (n) => n.props.id === 'epubx-locate-input')[0].props.value, locateHit.preview.match)
const approxState = locateState.slice()
approxState[35] = {
  query: '她沿着石阶……风从窗缝', mode: 'approximate', approximate: true, total: 1, limit: 10, truncated: false,
  matchedProfiles: [], hits: [{ ...locateHit, coverage: 92 }],
}
overrides = approxState
hookIndex = 0
const approxTree = EpubSearchPage({ t, pickDirectory: async () => null })
const approxText = collectText(approxTree)
assert.ok(approxText.includes('近似定位'), 'approximate summary shown')
assert.equal(findAll(approxTree, (n) => n.type?.name === 'LocateHitCard')[0].props.hit.coverage, 92)
const customWidthState = base.slice()
customWidthState[38] = 640
overrides = customWidthState
hookIndex = 0
const customWidthTree = EpubSearchPage({ t, pickDirectory: async () => null })
assert.equal(findAll(customWidthTree, (n) => n.props.className === 'epubx-workspace')[0].props.style['--epubx-side-width'], '640px')
assert.equal(findAll(customWidthTree, (n) => n.props.role === 'separator')[0].props['aria-valuenow'], 640)

// 5. Import progress and root warnings.
const warningState = base.slice()
warningState[0] = { ...base[0], rootWritable: false, warnings: [{ folder: 'x', message: 'bad' }] }
warningState[9] = true // importing
overrides = warningState
hookIndex = 0
const warningTree = EpubSearchPage({ t, pickDirectory: async () => null })
const warningText = collectText(warningTree)
assert.ok(warningText.includes('正在导入 EPUB…'))
assert.ok(findAll(warningTree, (n) => n.type?.name === 'ProgressBar').length >= 1)
const warningBanners = findAll(warningTree, (n) => n.type?.name === 'NoticeBanner').map((n) => n.props.notice.text)
assert.ok(warningBanners.some((text) => text.includes('书库根目录当前不可写')))
assert.ok(warningBanners.some((text) => text.includes('缺少有效的 book.json')))

console.log('client page render-logic checks passed:', { hooks: hookIndex, scenarios: 8 })
