// Stateful page harness for display-only book categories (v1.4.3).
// It mounts the real EpubSearchPage against a fake plugin API and walks:
// grouped view → create category → assign/move books → validation → rename
// failure/retry → collapse → delete category → flat list → reload persistence.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = (name) => readFileSync(path.join(rootDir, 'src/client', name), 'utf8')

// ── small hooks engine (same shape as tests/book-scoped-profiles-smoke.mjs) ─
let now = 0
let timerId = 1
const timers = new Map()
function fakeSetTimeout(fn, ms) { const id = timerId++; timers.set(id, { fn, due: now + (Number(ms) || 0) }); return id }
function fakeClearTimeout(id) { timers.delete(id) }
let activeRoot = null
function depsEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (!Object.is(a[i], b[i])) return false
  return true
}
async function settle(rounds = 80) {
  for (let i = 0; i < rounds; i += 1) {
    await new Promise((resolve) => setImmediate(resolve))
    if (activeRoot && activeRoot.dirty) { activeRoot.render(); continue }
    await Promise.resolve()
    if (!activeRoot || !activeRoot.dirty) return
  }
  throw new Error('render did not settle')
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

// ── a fake plugin API that stores the same display-only state as the Host ────
const makeBook = (id, title, author) => ({
  id, title, authors: [author], language: 'zh-CN', chapterCount: 1, charCount: 100,
  indexStatus: 'ready', indexBuiltAt: '2026-12-26T10:00:00.000Z', profileCount: 0,
})
const BOOK_A = makeBook('book-a', '甲书：山海旧闻', '作者甲')
const BOOK_B = makeBook('book-b', '乙书：此刻在读', '作者乙')
const BOOK_C = makeBook('book-c', '丙书：雨夜来信', '作者丙')
const BOOK_D = makeBook('book-d', '丁书：远方灯塔', '作者丁')
const books = [BOOK_A, BOOK_B, BOOK_C, BOOK_D]
let savedGroups = []
let savedViewMode = 'flat'
let failNextGroupSave = null
let saveGate = null
const calls = []
const clone = (value) => JSON.parse(JSON.stringify(value))
function reply(status, payload) {
  return { ok: status >= 200 && status < 300, status, json: async () => clone(payload) }
}
function readingContextPayload() {
  const active = BOOK_B
  return {
    activeBookId: active.id,
    activeBook: { id: active.id, title: active.title, chapterCount: active.chapterCount },
    explicit: true, progressChapter: null, progressChapterLabel: null,
    books: books.map((book) => ({
      id: book.id, title: book.title, chapterCount: book.chapterCount,
      progressChapter: null, active: book.id === active.id,
    })),
  }
}
async function fakeFetch(url, options = {}) {
  const action = String(url).split('/').pop()
  const body = options.body ? JSON.parse(options.body) : {}
  calls.push({ action, body })
  if (action === 'state') {
    return reply(200, {
      ok: true, configured: true, libraryRoot: '/tmp/epubx-library', suggestedRoot: '',
      rootExists: true, rootWritable: true, warnings: [], books, readingContext: readingContextPayload(),
      bookGroups: { schema: 1, groups: savedGroups, viewMode: savedViewMode },
    })
  }
  if (action === 'book-groups-save') {
    if (saveGate) await saveGate.promise
    if (failNextGroupSave) {
      const failure = failNextGroupSave
      failNextGroupSave = null
      return reply(failure.status || 400, { ok: false, error: failure.error || failure })
    }
    savedGroups = clone(body.groups || [])
    savedViewMode = body.viewMode === 'grouped' ? 'grouped' : 'flat'
    return reply(200, { ok: true, bookGroups: { schema: 1, groups: savedGroups, viewMode: savedViewMode } })
  }
  if (action === 'profiles') return reply(200, { ok: true, profiles: [], warnings: [] })
  if (action === 'book') {
    const book = books.find((item) => item.id === body.bookId)
    return reply(200, {
      ok: true, book,
      chapters: [{ index: 0, number: 1, title: '第一章', charCount: 5, globalStart: 0 }],
      index: { status: 'ready', builtAt: book.indexBuiltAt, stats: null },
    })
  }
  if (action === 'chapter') {
    return reply(200, {
      ok: true, index: 0, number: 1, title: '第一章', chapterLabel: '目录单元 1 · 第一章',
      text: '正文内容。', charCount: 5, chapterCount: 1,
    })
  }
  if (action === 'analysis-status') return reply(200, { ok: true, jobs: [] })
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
  fetch: fakeFetch, setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout,
  globalThis: null,
}
context.globalThis = context
vm.createContext(context)
vm.runInContext([
  src('locales.js'), src('core.js'), src('components.js'), src('app.js'),
  'this.__test = { EpubSearchPage, DICT_ZH, DICT_EN, normalizeBookGroups, bookGroupShelves, bookGroupIdFor };',
].join('\n'), context)
const { EpubSearchPage, DICT_ZH, DICT_EN, normalizeBookGroups, bookGroupShelves, bookGroupIdFor } = context.__test
const t = (key, params) => {
  let value = DICT_ZH[key]
  if (value === undefined) throw new Error('missing locale key ' + key)
  if (params) value = value.replace(/\{(\w+)\}/g, (m, name) => name in params ? String(params[name]) : m)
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
const hasClass = (node, name) => String(node && node.props && node.props.className || '').split(/\s+/).includes(name)
const byClass = (name, scope = activeRoot.tree) => findAll(scope, (node) => hasClass(node, name))
const wholeText = () => collectText(activeRoot.tree)
const buttonByText = (text, scope = activeRoot.tree) => findAll(scope, (node) => node.type === 'button' && collectText(node).trim() === text)[0]
function buttonByAriaLabel(label, scope = activeRoot.tree) {
  return findAll(scope, (node) => node.type === 'button' && node.props['aria-label'] === label)[0]
}
async function click(node, label = 'button') {
  assert.ok(node, `expected ${label} to exist`)
  node.props.onClick()
  await settle()
}
const viewButton = (label) => buttonByText(label, byClass('epubx-view-switch')[0])
const bookSelect = () => findAll(activeRoot.tree, (node) => node.type === 'select' && node.props.id === 'epubx-book-select')[0]
const assignmentSelect = () => findAll(activeRoot.tree, (node) => node.type === 'select' && node.props.id === 'epubx-book-group-select')[0]
const optionTexts = (select) => findAll(select, (node) => node.type === 'option').map(collectText)
const shelfByName = (name) => byClass('epubx-group-shelf').find((shelf) => byClass('epubx-group-name', shelf).some((node) => collectText(node) === name))
const shelfNames = () => byClass('epubx-group-shelf').map((shelf) => collectText(byClass('epubx-group-name', shelf)[0]))
const ungroupedShelf = () => byClass('epubx-group-shelf-ungrouped')[0]
const putButtonFor = (name) => buttonByText('放入此分类', shelfByName(name))
const moveOutButton = () => buttonByText('移回未分组', ungroupedShelf())
const groupBookButtons = (scope = activeRoot.tree) => byClass('epubx-group-book', scope)
const groupBookButton = (scope, bookId) => groupBookButtons(scope).find((node) => node.props['data-book-id'] === bookId)
const selectedBookTitle = () => collectText(byClass('epubx-book-title')[0])
const groupForm = () => byClass('epubx-group-form')[0]
const groupNameInput = () => findAll(activeRoot.tree, (node) => node.type === 'input'
  && (node.props['aria-label'] === '新分类的名称' || node.props['aria-label'] === '分类名称'))[0]
const saveCalls = () => calls.filter((call) => call.action === 'book-groups-save')
const lastSave = () => saveCalls().at(-1)
async function changeValue(node, value, label = 'control') {
  assert.ok(node, `expected ${label} to exist`)
  node.props.onChange({ target: { value } })
  await settle()
}
async function submitGroupForm() {
  const form = groupForm()
  assert.ok(form, 'group form is open')
  form.props.onSubmit({ preventDefault() {} })
  await settle()
}
async function createGroup(name) {
  await click(buttonByText('新建分类'), 'New category')
  await changeValue(groupNameInput(), name, 'new category name input')
  await submitGroupForm()
  assert.equal(groupForm(), undefined, 'create form closes after a successful save')
  return savedGroups.at(-1).id
}

// ── pure helpers ─────────────────────────────────────────────────────────────
{
  const plain = (value) => JSON.parse(JSON.stringify(value))
  const normalized = plain(normalizeBookGroups({
    viewMode: 'grouped',
    groups: [
      { id: 'g1', name: ' 悬疑 ', bookIds: ['book-a', 'book-a', 'ghost'] },
      { id: 'g2', name: '悬疑', bookIds: ['book-b'] },
      { id: 'g3', name: '文学', bookIds: ['book-a', 'book-b'] },
    ],
  }))
  assert.equal(normalized.viewMode, 'grouped')
  assert.deepEqual(normalized.groups, [
    { id: 'g1', name: '悬疑', bookIds: ['book-a', 'ghost'] },
    { id: 'g3', name: '文学', bookIds: ['book-b'] },
  ])
  const shelves = plain(bookGroupShelves(books, normalized))
  assert.deepEqual(shelves.shelves.map((shelf) => shelf.books.map((book) => book.id)), [['book-a'], ['book-b']],
    'unknown and repeated memberships are ignored in the rendered shelves')
  assert.deepEqual(shelves.ungrouped.books.map((book) => book.id), ['book-c', 'book-d'])
  assert.equal(bookGroupIdFor(normalized, 'book-b'), 'g3')
  assert.equal(bookGroupIdFor(normalized, 'book-d'), null)
  assert.deepEqual(plain(normalizeBookGroups(undefined)), { schema: 1, groups: [], viewMode: 'flat' })
  assert.deepEqual(Object.keys(DICT_ZH).sort(), Object.keys(DICT_EN).sort(), 'Chinese and English dictionaries have the same keys')
  const css = src('styles.css')
  const primaryRule = css.match(/\.epubx-btn-primary,\s*\n\.epubx-btn-ai\s*\{([\s\S]*?)\}/)
  assert.ok(primaryRule, 'primary button rule exists')
  assert.match(primaryRule[1], /color:\s*var\(--dsw-alias-label-primary\)/,
    'primary buttons keep readable label text on a themed tinted surface')
  assert.ok(!/color:\s*var\(--dsw-alias-bg-base\)/.test(primaryRule[1]),
    'primary button text never relies on bg-base, which can equal the fill in custom themes')
}

function mount() {
  const root = new Root(EpubSearchPage, { t, pickDirectory: async () => null })
  activeRoot = root
  root.render()
  return root
}

// ── 1. Original flat selector remains the default and works ──────────────────
let root = mount(); await settle()
assert.equal(bookSelect().props.value, BOOK_B.id, 'opening still focuses the saved chat book')
assert.equal(byClass('epubx-group-picker').length, 0, 'flat list is still the default view')
assert.equal(viewButton('列表').props['aria-pressed'], 'true')
assert.equal(viewButton('分类文件夹').props['aria-pressed'], 'false')
assert.equal(saveCalls().length, 0, 'merely opening the page saves nothing')
await changeValue(bookSelect(), BOOK_A.id, 'flat book select')
assert.equal(selectedBookTitle(), BOOK_A.title)
assert.equal(calls.filter((call) => call.action === 'book').at(-1).body.bookId, BOOK_A.id)

// ── 2. Switch to grouped folders; no categories yet shows the ungrouped shelf ─
await click(viewButton('分类文件夹'), 'grouped view button')
assert.equal(savedViewMode, 'grouped')
assert.deepEqual(lastSave().body, { groups: [], viewMode: 'grouped' })
assert.equal(bookSelect(), undefined, 'grouped view uses folders, not the long flat select')
assert.equal(byClass('epubx-group-intro').length, 1)
assert.ok(collectText(byClass('epubx-group-intro')[0]).includes('还没有分类'))
assert.deepEqual(shelfNames(), ['未分组'])
assert.deepEqual(groupBookButtons().map((node) => node.props['data-book-id']), books.map((book) => book.id))
assert.equal(groupBookButton(ungroupedShelf(), BOOK_A.id).props['aria-current'], 'true')

// Selecting another book directly inside its folder goes through the same path.
await click(groupBookButton(ungroupedShelf(), BOOK_C.id), 'C in ungrouped folder')
assert.equal(selectedBookTitle(), BOOK_C.title)
assert.equal(calls.filter((call) => call.action === 'book').at(-1).body.bookId, BOOK_C.id)
assert.equal(groupBookButton(ungroupedShelf(), BOOK_C.id).props['aria-current'], 'true')
assert.equal(groupBookButton(ungroupedShelf(), BOOK_A.id).props['aria-current'], undefined)

// ── 3. Create a category: empty name blocked, valid name saved and rendered ──
await click(buttonByText('新建分类'), 'New category')
assert.ok(groupForm())
assert.equal(findAll(groupForm(), (node) => node.type === 'button' && node.props.type === 'submit')[0].props.disabled, true)
const savesBeforeCreate = saveCalls().length
await changeValue(groupNameInput(), '   ', 'whitespace-only name')
assert.equal(findAll(groupForm(), (node) => node.type === 'button' && node.props.type === 'submit')[0].props.disabled, true)
assert.equal(saveCalls().length, savesBeforeCreate, 'whitespace-only names make no API request')
await changeValue(groupNameInput(), '  悬疑推理  ', 'category name')
await submitGroupForm()
assert.equal(saveCalls().length, savesBeforeCreate + 1)
const firstGroupId = savedGroups[0].id
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑推理', bookIds: [] }])
assert.equal(groupForm(), undefined)
let mysteryShelf = shelfByName('悬疑推理')
assert.ok(mysteryShelf)
assert.equal(collectText(byClass('epubx-group-count', mysteryShelf)[0]), '0')
assert.ok(collectText(mysteryShelf).includes('这个分类还没有书'))
assert.deepEqual(shelfNames(), ['悬疑推理', '未分组'])
assert.deepEqual(optionTexts(assignmentSelect()), ['未分组', '悬疑推理'])
assert.equal(assignmentSelect().props.value, '', 'the selected ungrouped book starts unassigned')
const firstPutButton = putButtonFor('悬疑推理')
assert.ok(firstPutButton, 'a target category exposes an explicit Put here button for the selected book')
assert.ok(firstPutButton.props.title.includes(BOOK_C.title) && firstPutButton.props.title.includes('悬疑推理'),
  'the button tooltip names the selected book and target category')
assert.equal(buttonByText('放入此分类', ungroupedShelf()), undefined,
  'the shelf already containing the selected book has no Put here button')

// ── 4. Put the selected book into a category and move it between categories ─
await click(firstPutButton, 'Put selected C into Mystery')
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑推理', bookIds: [BOOK_C.id] }])
assert.equal(assignmentSelect().props.value, firstGroupId)
mysteryShelf = shelfByName('悬疑推理')
assert.deepEqual(groupBookButtons(mysteryShelf).map((node) => node.props['data-book-id']), [BOOK_C.id])
assert.equal(groupBookButton(mysteryShelf, BOOK_C.id).props['aria-current'], 'true')
assert.ok(!collectText(ungroupedShelf()).includes(BOOK_C.title), 'the book appears in exactly one category')
assert.equal(byClass('epubx-group-current', mysteryShelf).length, 1)
assert.equal(byClass('epubx-group-current', ungroupedShelf()).length, 0)
assert.equal(calls.filter((call) => call.action === 'book').at(-1).body.bookId, BOOK_C.id, 'filing does not change the selected book')
assert.equal(putButtonFor('悬疑推理'), undefined, 'the placed book’s category shows Current instead of a Put here button')
assert.ok(moveOutButton(), 'the Ungrouped shelf offers Move back for the selected filed book')
await click(moveOutButton(), 'Move C back to Ungrouped with the shelf button')
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑推理', bookIds: [] }])
assert.equal(assignmentSelect().props.value, '')
assert.equal(groupBookButton(ungroupedShelf(), BOOK_C.id).props['aria-current'], 'true')
assert.ok(putButtonFor('悬疑推理'), 'the target category offers Put here again after the book returns to Ungrouped')
await changeValue(assignmentSelect(), firstGroupId, 'put C back with the category select')
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑推理', bookIds: [BOOK_C.id] }])

await click(groupBookButton(ungroupedShelf(), BOOK_A.id), 'A in ungrouped folder')
assert.equal(assignmentSelect().props.value, '')
await click(putButtonFor('悬疑推理'), 'Put selected A into Mystery')
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id, BOOK_A.id], 'assigning appends without duplicating existing members')
assert.equal(assignmentSelect().props.value, firstGroupId)
assert.deepEqual(groupBookButtons(shelfByName('悬疑推理')).map((node) => node.props['data-book-id']), [BOOK_C.id, BOOK_A.id])
await click(moveOutButton(), 'move A back to Ungrouped with the shelf button')
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id])
assert.ok(groupBookButton(ungroupedShelf(), BOOK_A.id), 'removing from a category never removes the book')
assert.equal(assignmentSelect().props.value, '')

// Second category, plus a category list and folder order that follow saved order.
const secondGroupId = await createGroup('文学')
assert.deepEqual(savedGroups.map((group) => group.name), ['悬疑推理', '文学'])
const literaturePutButton = putButtonFor('文学')
assert.ok(literaturePutButton, 'the new category offers Put here for the currently selected book')
assert.ok(literaturePutButton.props['aria-label'].includes(BOOK_A.title) && literaturePutButton.props['aria-label'].includes('文学'),
  'the Put here button has a contextual accessible name')
await click(literaturePutButton, 'Put selected A into Literature')
assert.deepEqual(savedGroups[1].bookIds, [BOOK_A.id])
assert.deepEqual(shelfNames(), ['悬疑推理', '文学', '未分组'])
assert.deepEqual(groupBookButtons(ungroupedShelf()).map((node) => node.props['data-book-id']), [BOOK_B.id, BOOK_D.id])
assert.equal(byClass('epubx-group-current', shelfByName('文学')).length, 1)
assert.deepEqual(optionTexts(assignmentSelect()), ['未分组', '悬疑推理', '文学'])
assert.equal(assignmentSelect().props.value, secondGroupId)

// A book can move directly between categories by clicking the target’s button.
await click(putButtonFor('悬疑推理'), 'move selected A from Literature to Mystery')
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id, BOOK_A.id])
assert.deepEqual(savedGroups[1].bookIds, [], 'moving to another category removes the book from its previous category')
assert.equal(assignmentSelect().props.value, firstGroupId)
assert.ok(putButtonFor('文学'), 'the previous category now offers Put here for the selected book')
await click(putButtonFor('文学'), 'move selected A back into Literature')
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id])
assert.deepEqual(savedGroups[1].bookIds, [BOOK_A.id])
assert.equal(assignmentSelect().props.value, secondGroupId)

// ── 5. Duplicate/invalid names stay in the form, make no request and can be cancelled
const savesBeforeDuplicate = saveCalls().length
await click(buttonByText('新建分类'), 'New category again')
assert.equal(groupNameInput().props.maxLength, 40)
await changeValue(groupNameInput(), '  悬疑推理  ', 'duplicate category name')
await submitGroupForm()
assert.equal(saveCalls().length, savesBeforeDuplicate, 'a duplicate category name never reaches the Host')
assert.ok(collectText(groupForm()).includes('已经有同名分类，请换一个名称。'))
assert.equal(groupNameInput().props.value, '  悬疑推理  ', 'the typed name is preserved for correction')
await click(buttonByText('取消', groupForm()), 'cancel category form')
assert.equal(groupForm(), undefined)
assert.equal(byClass('epubx-inline-error').length, 0, 'cancelling clears the form error')
assert.equal(savedGroups.length, 2)

// ── 6. Rename, including a failed save that keeps the old grouping and retries
await click(buttonByAriaLabel('重命名分类“悬疑推理”'), 'rename Mystery')
assert.equal(groupNameInput().props.value, '悬疑推理')
await changeValue(groupNameInput(), ' 推理小说 ', 'renamed category')
await submitGroupForm()
assert.equal(savedGroups[0].name, '推理小说')
assert.ok(shelfByName('推理小说') && !shelfByName('悬疑推理'))
assert.deepEqual(optionTexts(assignmentSelect()), ['未分组', '推理小说', '文学'])

await click(buttonByAriaLabel('重命名分类“推理小说”'), 'rename Mystery again')
await changeValue(groupNameInput(), '悬疑新名', 'new category name')
const savesBeforeFailure = saveCalls().length
failNextGroupSave = { status: 400, error: { code: 'BOOK_GROUPS_INVALID', message: '模拟保存失败' } }
await submitGroupForm()
assert.equal(saveCalls().length, savesBeforeFailure + 1)
assert.equal(savedGroups[0].name, '推理小说', 'a failed save never commits the new category name')
assert.deepEqual(optionTexts(assignmentSelect()), ['未分组', '推理小说', '文学'], 'other controls still show the committed grouping')
assert.ok(groupForm(), 'rename form stays open for retry')
assert.equal(groupNameInput().props.value, '悬疑新名')
assert.ok(collectText(groupForm()).includes('分类数据格式无效'), 'the inline form shows the localized save error')
await submitGroupForm()
assert.equal(savedGroups[0].name, '悬疑新名')
assert.equal(groupForm(), undefined)
assert.ok(shelfByName('悬疑新名'))

// ── 7. Collapse/expand a category locally; the files remain selected and counted
await click(groupBookButton(shelfByName('悬疑新名'), BOOK_C.id), 'C inside renamed category')
assert.equal(assignmentSelect().props.value, firstGroupId)
const savesBeforeCollapse = saveCalls().length
let mysteryToggle = findAll(shelfByName('悬疑新名'), (node) => node.type === 'button' && node.props['aria-expanded'] !== undefined)[0]
await click(mysteryToggle, 'collapse category')
mysteryShelf = shelfByName('悬疑新名')
assert.equal(findAll(mysteryShelf, (node) => node.type === 'button' && node.props['aria-expanded'] !== undefined)[0].props['aria-expanded'], 'false')
assert.equal(groupBookButtons(mysteryShelf).length, 0, 'collapsed category hides its books')
assert.equal(collectText(byClass('epubx-group-count', mysteryShelf)[0]), '1', 'collapsed category keeps its count')
assert.equal(byClass('epubx-group-current', mysteryShelf).length, 1, 'collapsed category still marks the current book')
assert.equal(saveCalls().length, savesBeforeCollapse, 'collapsing is local UI state and does not write')
mysteryToggle = findAll(mysteryShelf, (node) => node.type === 'button' && node.props['aria-expanded'] !== undefined)[0]
await click(mysteryToggle, 'expand category')
assert.equal(groupBookButtons(shelfByName('悬疑新名')).length, 1)
assert.equal(byClass('epubx-group-book', shelfByName('悬疑新名'))[0].props['aria-current'], 'true')

// ── 8. Delete asks first, keeps books, and returns them to Ungrouped ─────────
await click(groupBookButton(shelfByName('文学'), BOOK_A.id), 'A before deleting its category')
const savesBeforeDelete = saveCalls().length
await click(buttonByAriaLabel('删除分类“文学”'), 'delete Literature')
let confirm = byClass('epubx-group-confirm')[0]
assert.ok(confirm, 'deletion asks for confirmation inline')
assert.ok(collectText(confirm).includes('书不会被删除'))
const cancelDelete = buttonByText('取消', confirm)
assert.equal(cancelDelete.props.autoFocus, true, 'the confirmation moves keyboard focus to the safe Cancel action')
assert.equal(typeof confirm.props.onKeyDown, 'function', 'the confirmation handles Escape')
assert.equal(saveCalls().length, savesBeforeDelete, 'opening the confirmation saves nothing')
await click(cancelDelete, 'cancel delete')
assert.equal(byClass('epubx-group-confirm').length, 0)
assert.ok(shelfByName('文学'), 'cancelling leaves the category in place')
assert.equal(saveCalls().length, savesBeforeDelete)
await click(buttonByAriaLabel('删除分类“文学”'), 'delete Literature again')
confirm = byClass('epubx-group-confirm')[0]
confirm.props.onKeyDown({ key: 'Escape', preventDefault() {} })
await settle()
assert.equal(byClass('epubx-group-confirm').length, 0, 'Escape cancels deletion')
assert.ok(shelfByName('文学'), 'Escape keeps the category')
assert.equal(saveCalls().length, savesBeforeDelete, 'Escape saves nothing')
await click(buttonByAriaLabel('删除分类“文学”'), 'delete Literature one more time')
confirm = byClass('epubx-group-confirm')[0]
await click(buttonByText('删除分类', confirm), 'confirm delete')
assert.equal(saveCalls().length, savesBeforeDelete + 1)
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑新名', bookIds: [BOOK_C.id] }])
assert.equal(shelfByName('文学'), undefined)
assert.ok(groupBookButton(ungroupedShelf(), BOOK_A.id), 'a book from the deleted category returns to Ungrouped')
assert.equal(selectedBookTitle(), BOOK_A.title, 'deleting its category does not reset or delete the selected book')
assert.equal(assignmentSelect().props.value, '', 'the selected returning book is now ungrouped')
assert.deepEqual(optionTexts(assignmentSelect()), ['未分组', '悬疑新名'])
assert.equal(byClass('epubx-group-current', ungroupedShelf()).length, 1)
assert.equal(books.length, 4, 'all books still exist after deleting a category')

// ── 9. A failed view switch keeps the current view; retry then flat list works
failNextGroupSave = { status: 400, error: { code: 'BOOK_GROUPS_INVALID', message: '模拟保存失败' } }
await click(viewButton('列表'), 'switch to flat (will fail)')
assert.equal(savedViewMode, 'grouped', 'the old view stays saved after a failure')
assert.equal(byClass('epubx-group-picker').length, 1, 'the grouped view stays visible after a failure')
assert.equal(bookSelect(), undefined)
const topError = byClass('epubx-inline-error')[0]
assert.ok(topError && collectText(topError).includes('分类数据格式无效'))
await click(viewButton('列表'), 'switch to flat retry')
assert.equal(savedViewMode, 'flat')
assert.deepEqual(savedGroups, [{ id: firstGroupId, name: '悬疑新名', bookIds: [BOOK_C.id] }], 'changing the view keeps categories intact')
assert.ok(bookSelect(), 'flat list view returns')
assert.equal(bookSelect().props.value, BOOK_A.id, 'the selected book survives switching views')
assert.deepEqual(optionTexts(bookSelect()), books.map((book) => `${book.title} — ${book.authors.join('、')}`))
assert.equal(byClass('epubx-group-picker').length, 0)

// ── 10. The grouped view and its categories persist across a full remount ────
await click(viewButton('分类文件夹'), 'switch back to grouped before reload')
assert.equal(savedViewMode, 'grouped')
const savesBeforeReload = saveCalls().length
root.unmount(); activeRoot = null
root = mount(); await settle()
assert.equal(saveCalls().length, savesBeforeReload, 'loading the page never rewrites saved categories')
assert.equal(bookSelect(), undefined, 'the saved grouped view is restored directly')
assert.deepEqual(shelfNames(), ['悬疑新名', '未分组'])
assert.deepEqual(groupBookButtons(shelfByName('悬疑新名')).map((node) => node.props['data-book-id']), [BOOK_C.id])
assert.deepEqual(groupBookButtons(ungroupedShelf()).map((node) => node.props['data-book-id']), [BOOK_A.id, BOOK_B.id, BOOK_D.id])
assert.equal(selectedBookTitle(), BOOK_B.title, 'the saved chat book is still the initial selection after reload')
assert.equal(assignmentSelect().props.value, '', 'that initial book is correctly shown as ungrouped')
assert.equal(byClass('epubx-group-current', ungroupedShelf()).length, 1)
assert.ok(groupBookButton(shelfByName('悬疑新名'), BOOK_C.id), 'the former collapsed state resets to visible on a fresh page')
await click(groupBookButton(ungroupedShelf(), BOOK_D.id), 'D after reload')
assert.equal(selectedBookTitle(), BOOK_D.title, 'selecting inside a folder still works after reload')

// ── 11. Even when every book is filed, the empty Ungrouped shelf stays as a
//       visible Move back destination with an explicit button ───────────────
for (const bookId of [BOOK_B.id, BOOK_A.id, BOOK_D.id]) {
  await click(groupBookButton(ungroupedShelf(), bookId), `select ${bookId} before filing it`)
  await click(putButtonFor('悬疑新名'), `Put ${bookId} into the only category`)
}
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id, BOOK_B.id, BOOK_A.id, BOOK_D.id])
assert.equal(groupBookButtons(ungroupedShelf()).length, 0)
assert.ok(ungroupedShelf(), 'the empty Ungrouped shelf stays visible as a destination')
assert.equal(collectText(byClass('epubx-group-count', ungroupedShelf())[0]), '0')
assert.ok(collectText(ungroupedShelf()).includes('所有书都已经放进分类了'))
assert.equal(assignmentSelect().props.value, firstGroupId)
assert.ok(moveOutButton(), 'the empty Ungrouped shelf still offers Move back for the selected filed book')
await click(moveOutButton(), 'Move D back to Ungrouped from the empty shelf')
assert.deepEqual(savedGroups[0].bookIds, [BOOK_C.id, BOOK_B.id, BOOK_A.id])
assert.equal(assignmentSelect().props.value, '')
assert.equal(groupBookButton(ungroupedShelf(), BOOK_D.id).props['aria-current'], 'true')
assert.equal(byClass('epubx-group-current', shelfByName('悬疑新名')).length, 0)

assert.ok(!calls.some((call) => ['settings', 'context-set-book', 'import', 'rebuild', 'analyze', 'context-set-progress'].includes(call.action)),
  'grouping never calls a data-changing book/reading settings endpoint')
assert.equal(timers.size, 0, 'no polling timers are left behind')

root.unmount(); activeRoot = null
console.log('book groups page flow passed:', {
  saves: saveCalls().length,
  categories: savedGroups.map((group) => group.name),
  books: books.length,
})
