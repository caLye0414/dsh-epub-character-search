// Stateful page harness for per-book profile archives: opening the page
// follows the saved chat book, switching books never mixes archives, and a
// background analysis for another book only fills that book's own group.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (name) => readFileSync(path.join(rootDir, 'src/client', name), 'utf8')

// ── timers ──────────────────────────────────────────────────────────────────
let now = 0
let timerId = 1
const timers = new Map()
function fakeSetTimeout(fn, ms) { const id = timerId++; timers.set(id, { fn, due: now + (Number(ms) || 0) }); return id }
function fakeClearTimeout(id) { timers.delete(id) }
async function settle(rounds = 60) {
  for (let i = 0; i < rounds; i += 1) {
    await new Promise((resolve) => setImmediate(resolve))
    if (activeRoot && activeRoot.dirty) { activeRoot.render(); continue }
    await Promise.resolve()
    if (!activeRoot || !activeRoot.dirty) return
  }
  throw new Error('render did not settle')
}
async function advance(ms) {
  const target = now + ms
  for (;;) {
    let next = null
    for (const [id, t] of timers) if (t.due <= target && (!next || t.due < next.t.due)) next = { id, t }
    if (!next) break
    timers.delete(next.id)
    now = next.t.due
    const maybePromise = next.t.fn()
    if (maybePromise && typeof maybePromise.then === 'function') await maybePromise
    await settle()
  }
  now = target
  await settle()
}

// ── hooks engine (same shape as tests/client-flow-smoke.mjs) ────────────────
let activeRoot = null
function depsEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (!Object.is(a[i], b[i])) return false
  return true
}
class Root {
  constructor(Component, props) {
    this.Component = Component
    this.props = props
    this.hooks = []
    this.effects = new Map()
    this.cursor = 0
    this.pendingEffects = []
    this.tree = null
    this.dirty = true
    this.unmounted = false
  }
  render() {
    activeRoot = this
    this.cursor = 0
    this.pendingEffects = []
    this.dirty = false
    this.tree = this.Component(this.props)
    for (const e of this.pendingEffects) {
      const old = this.effects.get(e.index)
      if (old && depsEqual(old.deps, e.deps)) continue
      if (old && typeof old.cleanup === 'function') { try { old.cleanup() } catch {} }
      const cleanup = e.fn()
      this.effects.set(e.index, { deps: e.deps, cleanup })
    }
  }
  unmount() {
    for (const { cleanup } of this.effects.values()) if (typeof cleanup === 'function') cleanup()
    this.effects.clear()
    this.unmounted = true
    if (activeRoot === this) activeRoot = null
  }
}
const fakeReact = {
  Fragment: 'Fragment',
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children }
  },
  useState(initial) {
    const root = activeRoot
    const index = root.cursor++
    if (!(index in root.hooks)) root.hooks[index] = typeof initial === 'function' ? initial() : initial
    const set = (updater) => {
      const prev = root.hooks[index]
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (Object.is(next, prev)) return
      root.hooks[index] = next
      root.dirty = true
    }
    return [root.hooks[index], set]
  },
  useRef(initial) {
    const root = activeRoot
    const index = root.cursor++
    if (!(index in root.hooks)) root.hooks[index] = { current: initial }
    return root.hooks[index]
  },
  useMemo(fn, deps) {
    const root = activeRoot
    const index = root.cursor++
    const old = root.hooks[index]
    if (old && depsEqual(old.deps, deps)) return old.value
    const value = fn()
    root.hooks[index] = { value, deps }
    return value
  },
  useEffect(fn, deps) {
    const root = activeRoot
    const index = root.cursor++
    root.pendingEffects.push({ index, fn, deps })
  },
}

// ── fake server with three books, each with its own profile archive ─────────
const BOOK_A = { id: 'book-a', title: '甲书：旧档案', authors: ['作者甲'], chapterCount: 1, charCount: 100, indexStatus: 'ready', indexBuiltAt: '2026-12-20T10:00:00.000Z', profileCount: 1 }
const BOOK_B = { id: 'book-b', title: '乙书：当前阅读', authors: ['作者乙'], chapterCount: 1, charCount: 100, indexStatus: 'ready', indexBuiltAt: '2026-12-20T10:00:00.000Z', profileCount: 1 }
const BOOK_C = { id: 'book-c', title: '丙书：尚未分析', authors: ['作者丙'], chapterCount: 1, charCount: 100, indexStatus: 'ready', indexBuiltAt: '2026-12-20T10:00:00.000Z', profileCount: 0 }
// Deliberately not sorted by title: book-a is first in the list, while the
// saved current chat book is book-b. This is the exact situation that used to
// make the page show another book's profiles.
const books = [BOOK_A, BOOK_B, BOOK_C]

function makeProfile(id, name, alias, bookTitle, updatedAt) {
  return {
    id, name, aliases: [alias], bookTitle, createdAt: '2026-12-20T10:00:00.000Z', updatedAt,
    identity: { summary: `${name}的身份摘要。`, evidence: ['原文证据'] },
    appearance: null, clothing: null, personality: null, relationships: [], analyzedFrom: [name],
    analysis: {
      provider: 'mock', model: 'mock-model', analyzedAt: updatedAt,
      evidenceScope: { mode: 'full', totalChapters: 1, includedChapters: [1], totalOccurrences: 1, excerptCount: 1, evidenceChars: 20, bookChars: 20, contextWindowTokens: 128000 },
    },
  }
}
const profileA = makeProfile('character-a', '甲书人物', '甲', BOOK_A.title, '2026-12-20T10:05:00.000Z')
const profileB = makeProfile('character-b', '乙书人物', '乙', BOOK_B.title, '2026-12-20T10:06:00.000Z')
const archive = new Map([
  [BOOK_A.id, [profileA]],
  [BOOK_B.id, [profileB]],
  [BOOK_C.id, []],
])

let savedChatBookId = BOOK_B.id
function readingContextPayload() {
  const active = books.find((book) => book.id === savedChatBookId) || null
  return {
    activeBookId: active ? active.id : null,
    activeBook: active ? { id: active.id, title: active.title, chapterCount: active.chapterCount } : null,
    explicit: Boolean(active),
    progressChapter: null,
    progressChapterLabel: null,
    books: books.map((book) => ({ id: book.id, title: book.title, chapterCount: book.chapterCount, progressChapter: null, active: Boolean(active && active.id === book.id) })),
  }
}
const runningJobA = {
  id: 'analysis-new-a', bookId: BOOK_A.id, bookTitle: BOOK_A.title, query: '甲书新人物', profileId: null,
  status: 'running', startedAt: '2026-12-26T08:00:00.000Z', finishedAt: null, profile: null, evidenceScope: null, error: null,
}
const calls = []
const profileCalls = []
const profileGates = new Map()
function reply(status, payload) { return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(JSON.stringify(payload)) } }
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r }); return { promise, resolve } }
const server = {
  jobs: [{ ...runningJobA }],
  finishJob(id, profile) {
    const job = this.jobs.find((item) => item.id === id)
    job.status = 'done'
    job.profile = profile
    job.finishedAt = '2026-12-26T08:01:00.000Z'
    job.evidenceScope = profile.analysis.evidenceScope
    const list = archive.get(job.bookId) || []
    archive.set(job.bookId, [...list.filter((item) => item.id !== profile.id), profile])
  },
}
async function fakeFetch(url, options = {}) {
  const action = String(url).split('/').pop()
  const body = options.body ? JSON.parse(options.body) : {}
  calls.push({ action, body })
  if (action === 'state') {
    return reply(200, { ok: true, configured: true, libraryRoot: '/tmp/epubx-library', suggestedRoot: '', rootExists: true, rootWritable: true, warnings: [], books, readingContext: readingContextPayload() })
  }
  if (action === 'profiles') {
    profileCalls.push(body.bookId)
    const gate = profileGates.get(body.bookId)
    if (gate) await gate.promise
    return reply(200, { ok: true, profiles: archive.get(body.bookId) || [], warnings: [] })
  }
  if (action === 'book') {
    const book = books.find((item) => item.id === body.bookId)
    return reply(200, { ok: true, book, chapters: [{ index: 0, number: 1, title: '第一章', charCount: 5, globalStart: 0 }], index: { status: 'ready', builtAt: book.indexBuiltAt, stats: null } })
  }
  if (action === 'chapter') {
    return reply(200, { ok: true, index: 0, number: 1, title: '第一章', chapterLabel: '目录单元 1 · 第一章', text: '正文内容。', charCount: 5, chapterCount: 1 })
  }
  if (action === 'analysis-status') return reply(200, { ok: true, jobs: server.jobs })
  throw new Error('unexpected action ' + action)
}

const context = {
  React: fakeReact, h: fakeReact.createElement, console, CLIENT_STYLES: '', AbortController,
  window: {
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout,
    requestAnimationFrame() { return 1 }, cancelAnimationFrame() {}, matchMedia() { return { matches: false } },
  },
  fetch: fakeFetch,
  setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout,
  globalThis: null,
}
context.globalThis = context
vm.createContext(context)
vm.runInContext([src('locales.js'), src('core.js'), src('components.js'), src('app.js'),
  'this.__test = { EpubSearchPage, DICT_ZH, DICT_EN };'].join('\n'), context)
const { EpubSearchPage, DICT_ZH } = context.__test
const t = (key, params) => {
  let value = DICT_ZH[key]
  if (value === undefined) throw new Error('missing locale key ' + key)
  if (params) value = value.replace(/\{(\w+)\}/g, (m, name) => name in params ? String(params[name]) : m)
  return value
}
function findAll(node, predicate, found = []) {
  if (node === null || node === undefined || typeof node === 'string' || typeof node === 'number' || typeof node === 'function') return found
  if (Array.isArray(node)) { for (const child of node) findAll(child, predicate, found); return found }
  if (typeof node === 'object' && 'type' in node) { if (predicate(node)) found.push(node); if (node.children !== undefined) findAll(node.children, predicate, found) }
  return found
}
function collectText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (node && typeof node === 'object' && 'type' in node) return collectText(node.children)
  return ''
}
function mount() {
  const root = new Root(EpubSearchPage, { t, pickDirectory: async () => null })
  activeRoot = root
  root.render()
  return root
}
const panelNode = () => findAll(activeRoot.tree, (n) => n.props.id === 'epubx-panel-profiles')[0]
const panelText = () => collectText(panelNode())
const groupNode = () => findAll(panelNode(), (n) => n.props.className === 'epubx-profile-book')[0]
const groupText = () => collectText(groupNode())
const profileCards = () => findAll(panelNode(), (n) => n.type?.name === 'ProfileCard')
const cardNames = () => profileCards().map((card) => card.props.profile.name).sort().join('、')
const tabCountText = () => collectText(findAll(activeRoot.tree, (n) => n.props.className === 'epubx-tab-count')[0])
const wholeText = () => collectText(activeRoot.tree)
async function chooseBook(bookId) {
  const select = findAll(activeRoot.tree, (n) => n.type === 'select')[0]
  assert.ok(select, 'book selector exists')
  select.props.onChange({ target: { value: bookId } })
  await settle()
}
async function openProfilesTab() {
  findAll(activeRoot.tree, (n) => n.props.id === 'epubx-tab-profiles')[0].props.onClick()
  await settle()
}

// ── 1. Opening the page starts on the saved chat book, not books[0] ─────────
let root = mount(); await settle()
assert.equal(findAll(activeRoot.tree, (n) => n.type === 'select')[0].props.value, BOOK_B.id, 'the selected book follows the saved chat book')
assert.equal(calls.find((c) => c.action === 'book').body.bookId, BOOK_B.id, 'only the focused book is opened')
assert.equal(profileCalls.join(','), BOOK_B.id, 'only the focused book’s archive is requested')
assert.ok(!calls.some((c) => c.action === 'context-set-book'), 'opening the page never rewrites the saved chat book')
await openProfilesTab()
assert.equal(findAll(activeRoot.tree, (n) => n.props.id === 'epubx-tab-profiles')[0].props['aria-selected'], 'true')
assert.ok(groupText().includes(BOOK_B.title), 'group heading shows the focused book title')
assert.ok(groupText().includes('1 位已分析人物'), 'group heading shows the focused book count')
assert.equal(cardNames(), '乙书人物', 'only the focused book’s character is listed')
assert.ok(!panelText().includes('甲书人物') && !panelText().includes('丙书'), 'other books never appear in this archive group')
assert.equal(tabCountText(), '1', 'tab count belongs to the focused book')
assert.ok(wholeText().includes(`《${BOOK_A.title}》正在后台分析「甲书新人物」…`), 'a running job for another book is still announced with its own title')

// ── 2. Manually switching books switches the whole archive group ────────────
await chooseBook(BOOK_A.id)
assert.deepEqual(profileCalls, [BOOK_B.id, BOOK_A.id], 'the selected book’s profiles are requested')
assert.equal(tabCountText(), '1')
assert.ok(groupText().includes(BOOK_A.title), 'heading follows the newly selected book')
assert.equal(cardNames(), '甲书人物', 'switching books shows that book’s own profiles')
assert.ok(!panelText().includes('乙书人物'), 'profiles from the previous book are not carried over')

await chooseBook(BOOK_C.id)
assert.ok(groupText().includes(BOOK_C.title))
assert.ok(groupText().includes('0 位已分析人物'))
assert.equal(profileCards().length, 0, 'a book with no analyzed characters shows no borrowed cards')
assert.ok(panelText().includes(`《${BOOK_C.title}》还没有已分析人物`), 'empty state names the selected book')
assert.ok(panelText().includes('不会归到其他书'))
assert.equal(tabCountText(), '0')
assert.ok(!panelText().includes('甲书人物') && !panelText().includes('乙书人物'))

// ── 3. A delayed archive response from an old book cannot leak into the new one
await chooseBook(BOOK_B.id)
const gateA = deferred(); profileGates.set(BOOK_A.id, gateA)
const selectA = findAll(activeRoot.tree, (n) => n.type === 'select')[0]
selectA.props.onChange({ target: { value: BOOK_A.id } })
await settle()
assert.equal(findAll(activeRoot.tree, (n) => n.type === 'select')[0].props.value, BOOK_A.id)
assert.equal(profileCalls.at(-1), BOOK_A.id, 'the old book request is still in flight')
await chooseBook(BOOK_B.id)
gateA.resolve(); profileGates.delete(BOOK_A.id)
await settle()
assert.equal(findAll(activeRoot.tree, (n) => n.type === 'select')[0].props.value, BOOK_B.id, 'the user stays on the newly selected book')
assert.ok(groupText().includes(BOOK_B.title), 'the late response does not replace the heading')
assert.equal(cardNames(), '乙书人物', 'the late old-book response cannot appear in the new book’s list')
assert.ok(!panelText().includes('甲书人物'))
assert.equal(tabCountText(), '1')

// ── 4. A background analysis finishing for another book fills only that group
const profileA2 = makeProfile('character-a-new', '甲书新人物', '新甲', BOOK_A.title, '2026-12-26T08:01:00.000Z')
server.finishJob(runningJobA.id, profileA2)
await advance(900)
assert.ok(wholeText().includes(`《${BOOK_A.title}》「甲书新人物」的人物档案已保存`), 'the other book’s completion is announced')
assert.equal(cardNames(), '乙书人物', 'the current book’s list is untouched by another book’s finished job')
assert.ok(groupText().includes(BOOK_B.title) && groupText().includes('1 位已分析人物'), 'the current book’s heading and count are untouched')
assert.ok(!panelText().includes('甲书新人物'), 'another book’s new archive stays out of the current group')
assert.equal(tabCountText(), '1')
assert.equal(timers.size, 0, 'polling stops after the background job settles')

const viewButton = findAll(activeRoot.tree, (n) => n.type === 'button' && collectText(n).includes('查看档案'))[0]
assert.ok(viewButton, 'the cross-book completion offers viewing its archive')
viewButton.props.onClick()
await settle()
assert.equal(findAll(activeRoot.tree, (n) => n.type === 'select')[0].props.value, BOOK_A.id, 'viewing the archive switches to its own book')
assert.equal(findAll(activeRoot.tree, (n) => n.props.id === 'epubx-tab-profiles')[0].props['aria-selected'], 'true', 'viewing opens the profiles tab')
assert.ok(groupText().includes(BOOK_A.title) && groupText().includes('2 位已分析人物'), 'the finished profile joined its own book group')
assert.equal(cardNames(), '甲书人物、甲书新人物')
assert.ok(!panelText().includes('乙书人物'), 'the other book’s archive is still separate')
assert.equal(profileCards().find((card) => card.props.profile.id === profileA2.id).props.expanded, true, 'the viewed archive opens expanded')
assert.equal(tabCountText(), '2')

// ── 5. Without a saved chat book the page falls back to the first listed book
root.unmount(); activeRoot = null
savedChatBookId = null
server.jobs = []
profileCalls.length = 0
root = mount(); await settle()
assert.equal(findAll(activeRoot.tree, (n) => n.type === 'select')[0].props.value, BOOK_A.id, 'first listed book is the fallback when no chat book is saved')
assert.equal(profileCalls.join(','), BOOK_A.id)
assert.ok(groupText().includes(BOOK_A.title))
assert.equal(cardNames(), '甲书人物、甲书新人物')
assert.ok(!panelText().includes('乙书人物'))
assert.equal(timers.size, 0, 'no background polling without running jobs')

root.unmount(); activeRoot = null
console.log('book-scoped profile archive harness passed:', { profileRequests: calls.filter((c) => c.action === 'profiles').length, books: books.length })
