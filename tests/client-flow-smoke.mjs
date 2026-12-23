// Stateful mini-React harness for EpubSearchPage: exercises search → analyze →
// search another name → poll → done → unmount/remount against a fake fetch.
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
async function settle(rounds = 40) {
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

// ── hooks engine ────────────────────────────────────────────────────────────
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

// ── fake fetch / server state ───────────────────────────────────────────────
const calls = []
let analyzeGate = null
let analysisStatusGate = null
let server = null
function deferred() { let resolve; const promise = new Promise((r) => { resolve = r }); return { promise, resolve } }

async function fakeFetch(url, options = {}) {
  const action = String(url).split('/').pop()
  const body = options.body ? JSON.parse(options.body) : {}
  calls.push({ action, body })
  if (action === 'analyze') {
    const gate = analyzeGate
    if (gate) await gate.promise
    return reply(200, { ok: true, job: server.startJob(body) })
  }
  if (action === 'analysis-status') {
    const gate = analysisStatusGate
    if (gate) await gate.promise
    return reply(200, { ok: true, jobs: JSON.parse(JSON.stringify(server.jobs)) })
  }
  if (action === 'search') return reply(200, { ok: true, ...server.search(body) })
  if (action === 'profiles') return reply(200, { ok: true, profiles: JSON.parse(JSON.stringify(server.profiles)), warnings: [] })
  if (action === 'book') return reply(200, { ok: true, ...server.book })
  if (action === 'state') return reply(200, { ok: true, ...server.state })
  if (action === 'chapter') return reply(200, { ok: true, index: 0, number: 1, title: '第一章 初到雾港', chapterLabel: '目录单元 1 · 第一章 初到雾港', text: server.chapterText, charCount: server.chapterText.length, chapterCount: 2 })
  throw new Error('unexpected action ' + action)
}
function reply(status, payload) { return { ok: status >= 200 && status < 300, status, json: async () => payload } }

// ── server model ────────────────────────────────────────────────────────────
const bookId = 'book-1'
const bookTitle = '测试之书：雾港来信'
const baseProfile = {
  id: 'character-hp', name: '哈利·波特', aliases: ['哈利', '小哈'],
  identity: { summary: '雾港的少年。', evidence: ['他今年十一岁'] }, appearance: null, clothing: null, personality: null, relationships: [],
  analyzedFrom: ['哈利'], bookTitle, createdAt: '2026-12-19T10:00:00.000Z', updatedAt: '2026-12-19T10:05:00.000Z',
  analysis: { provider: 'mock', model: 'mock-model', analyzedAt: '2026-12-19T10:05:00.000Z', evidenceScope: { mode: 'full', totalChapters: 2, includedChapters: [1, 2], totalOccurrences: 7, excerptCount: 2, evidenceChars: 620, bookChars: 620, contextWindowTokens: 128000 } },
}
let jobSeq = 0
server = {
  state: { configured: true, libraryRoot: '/tmp/lib', suggestedRoot: '', rootExists: true, rootWritable: true, warnings: [], books: [{ id: bookId, title: bookTitle, authors: ['测试作者'], chapterCount: 2, charCount: 620, indexStatus: 'ready', indexBuiltAt: '2026-12-19T10:00:00.000Z' }] },
  book: { book: { id: bookId, title: bookTitle, authors: ['测试作者'], chapterCount: 2, charCount: 620, indexStatus: 'ready', indexBuiltAt: '2026-12-19T10:00:00.000Z' }, chapters: [{ index: 0, number: 1, title: '第一章 初到雾港', charCount: 340, globalStart: 0 }, { index: 1, number: 2, title: '第二章 钟楼下的约定', charCount: 280, globalStart: 340 }], index: { status: 'ready', builtAt: 'x', stats: null } },
  chapterText: '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头。他今年十一岁，瘦小，额前有一道细细的伤疤。',
  profiles: [],
  jobs: [],
  currentJob: null,
  search(body) {
    const term = body.query
    const hit = { id: 'hit-0-21-23', order: 1, first: true, term, chapterIndex: 0, chapterNumber: 1, chapterTitle: '第一章 初到雾港', start: 21, end: 23, chapterChar: 22, chapterLength: 340, globalChar: 22, preview: { before: '清晨的雾还没散，', match: term, after: '提着一只旧皮箱走下码头。', beforeTruncated: false, afterTruncated: false } }
    return { query: term, normalizedQuery: term, terms: [term], matchedProfiles: [], total: 1, limit: 10, truncated: false, hits: [hit] }
  },
  startJob(body) {
    const id = `analysis-${++jobSeq}`
    const job = { id, bookId: body.bookId, bookTitle, query: body.query, profileId: body.profileId || null, status: 'running', startedAt: new Date(1700000000000 + jobSeq * 1000).toISOString(), finishedAt: null, profile: null, evidenceScope: null, error: null }
    this.jobs.push(job)
    this.currentJob = job
    return JSON.parse(JSON.stringify(job))
  },
  finishJob(id, profile) {
    const job = this.jobs.find((j) => j.id === id)
    job.status = 'done'; job.profile = profile; job.finishedAt = new Date(1700000100000 + jobSeq * 1000).toISOString()
    job.evidenceScope = profile.analysis.evidenceScope
    this.profiles = [...this.profiles.filter((p) => p.id !== profile.id), profile]
  },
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
const text = () => collectText(activeRoot.tree)
const countText = (needle) => text().split(needle).length - 1
const hitCards = () => findAll(activeRoot.tree, (n) => n.type?.name === 'HitCard')
function mount() {
  const root = new Root(EpubSearchPage, { t, pickDirectory: async () => null })
  activeRoot = root
  root.render()
  return root
}
function searchFor(term) {
  const input = findAll(activeRoot.tree, (n) => n.props.id === 'epubx-query')[0]
  assert.ok(input, 'search input exists')
  input.props.onChange({ target: { value: term } })
  activeRoot.render()
  const form = findAll(activeRoot.tree, (n) => n.type === 'form' && n.props.role === 'search')[0]
  form.props.onSubmit({ preventDefault() {} })
}

// ── 1. Boot, search, click AI analysis ─────────────────────────────────────
let root = mount(); await settle()
assert.ok(text().includes('测试之书：雾港来信'), 'booted into the library')
assert.equal(findAll(activeRoot.tree, (n) => n.type?.name === 'ReaderPane')[0].props.reader.text, server.chapterText, 'chapter loaded in reader')
searchFor('哈利'); await settle()
assert.ok(text().includes('共找到 1 次命中'), 'search hits shown')
assert.equal(hitCards().length, 1)
assert.equal(hitCards()[0].props.analysis.status, 'idle')

const startGate = deferred(); analyzeGate = startGate
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
assert.equal(calls.filter((c) => c.action === 'analyze').length, 1)
startGate.resolve(); analyzeGate = null
await settle()
assert.equal(hitCards()[0].props.analysis.status, 'running', 'hit card shows running')
const job1 = server.currentJob.id

// ── 2. Search another name while job 1 runs: it must not be cancelled ──────
searchFor('罗恩'); await settle()
assert.ok(text().includes('共找到 1 次命中'))
assert.equal(hitCards()[0].props.analysis.status, 'idle')
assert.ok(text().includes('正在后台分析「哈利」…'), 'background strip shows the still-running job')
assert.equal(findAll(activeRoot.tree, (n) => n.type?.name === 'ProgressBar').length, 1, 'queue progress bar')
const analyzeCallsBefore = calls.filter((c) => c.action === 'analyze').length
assert.equal(server.jobs.length, 1)
assert.equal(server.jobs[0].status, 'running', 'the host job is still running after searching another name')

// Poll: still running → no state loss.
await advance(900)
assert.ok(calls.some((c) => c.action === 'analysis-status'))
assert.ok(text().includes('正在后台分析「哈利」…'))
assert.equal(calls.filter((c) => c.action === 'analyze').length, analyzeCallsBefore)

// The job finishes while we look at 罗恩. Next poll should merge the profile.
const refreshed = { ...baseProfile, updatedAt: '2026-12-20T15:00:00.000Z' }
server.finishJob(job1, refreshed)
const statusCallsBeforeDone = calls.filter((c) => c.action === 'analysis-status').length
await advance(900)
assert.ok(text().includes('「哈利」的人物档案已保存'), 'background completion notice appears')
assert.equal(countText('「哈利」的人物档案已保存'), 1, 'exactly one completion notice for the finished character')
assert.equal(hitCards()[0].props.analysis.status, 'idle', 'unrelated character is unaffected')
const tabCount = findAll(activeRoot.tree, (n) => n.props.className === 'epubx-tab-count')[0]
assert.equal(collectText(tabCount), '1', 'finished profile is merged into the saved-list count')

// Polling stops once nothing runs.
const statusCallsAfterDone = calls.filter((c) => c.action === 'analysis-status').length
assert.ok(statusCallsAfterDone > statusCallsBeforeDone)
await advance(5000)
assert.equal(calls.filter((c) => c.action === 'analysis-status').length, statusCallsAfterDone, 'no polling after all jobs settled')
assert.equal(timers.size, 0, 'no timers left after completion')

// ── 3. Search back to the character: its completed state is still there ────
searchFor('哈利'); await settle()
assert.equal(hitCards()[0].props.analysis.status, 'done', 'searching back shows the finished analysis')
assert.equal(hitCards()[0].props.analysis.profile.name, '哈利·波特')
assert.equal(hitCards()[0].props.matchedProfile.id, 'character-hp')
assert.ok(!text().includes('后台分析'), 'current character is not repeated in the queue')

// ── 4. Start a re-analysis, leave the page (unmount), come back while running ─
const startGate2 = deferred(); analyzeGate = startGate2
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
assert.equal(calls.filter((c) => c.action === 'analyze').length, 2)
assert.ok(calls.at(-1).body.profileId === 'character-hp', 're-analysis carries the saved profile id')
startGate2.resolve(); analyzeGate = null
await settle()
const job2 = server.currentJob.id
assert.equal(hitCards()[0].props.analysis.status, 'running')
assert.ok(timers.size > 0, 'poll timer is armed while running')
root.unmount(); activeRoot = null
assert.equal(timers.size, 0, 'leaving the page clears its poll timer but does not touch the host job')
assert.equal(server.jobs.find((j) => j.id === job2).status, 'running', 'host job keeps running after unmount')

root = mount(); await settle()
assert.ok(text().includes('正在后台分析「哈利」…'), 'remount reconnects to the still-running job')
assert.ok(timers.size > 0, 'polling resumes after remount')

server.finishJob(job2, { ...refreshed, updatedAt: '2026-12-20T15:10:00.000Z' })
await advance(900)
assert.ok(text().includes('「哈利」的人物档案已保存'), 'completion after remount is announced')
assert.equal(countText('「哈利」的人物档案已保存'), 1, 're-analysis replaces its old notice instead of duplicating it')
assert.equal(timers.size, 0, 'polling stops again after the reconnected job settles')

// ── 5. A job that finishes while the page is away is visible on return ──────
searchFor('罗恩'); await settle()
const startGate3 = deferred(); analyzeGate = startGate3
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
startGate3.resolve(); analyzeGate = null
await settle()
const job3 = server.currentJob.id
root.unmount(); activeRoot = null
assert.equal(timers.size, 0)
const ronProfile = { ...baseProfile, id: 'character-ron', name: '罗恩·韦斯莱', aliases: ['罗恩'], analyzedFrom: ['罗恩'], identity: { summary: '罗恩的摘要。', evidence: ['他今年十一岁'] } }
server.finishJob(job3, ronProfile)
root = mount(); await settle()
assert.ok(text().includes('「罗恩」的人物档案已保存'), 'a job completed while away is reported after remount')
await advance(5000)
assert.ok(!text().includes('正在后台分析'), 'no stale running notice after reconnect')
assert.equal(timers.size, 0, 'no polling for already-finished jobs')

// ── 6. Analyze a second character while the first is still running ─────────
searchFor('哈利'); await settle()
const gate4 = deferred(); analyzeGate = gate4
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
gate4.resolve(); analyzeGate = null
await settle()
const job4 = server.currentJob.id
assert.equal(hitCards()[0].props.analysis.status, 'running')
searchFor('罗恩'); await settle()
assert.ok(text().includes('正在后台分析「哈利」…'), 'the first character waits in the background queue')
const gate5 = deferred(); analyzeGate = gate5
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
gate5.resolve(); analyzeGate = null
await settle()
const job5 = server.currentJob.id
assert.notEqual(job5, job4)
assert.equal(hitCards()[0].props.analysis.status, 'running', 'the second character shows its own running state')
assert.ok(text().includes('正在后台分析「哈利」…'), 'the first character is still in the background queue')
assert.ok(!text().includes('正在后台分析「罗恩」…'), 'the character on screen is not duplicated in the queue')
assert.ok(server.jobs.filter((j) => j.id === job4 || j.id === job5).every((j) => j.status === 'running'), 'both characters are being analyzed at once')

server.finishJob(job5, ronProfile)
await advance(900)
assert.equal(hitCards()[0].props.analysis.status, 'done', 'the second character finishes on its hit card')
assert.ok(text().includes('正在后台分析「哈利」…'), 'the first character is still running after the second finishes')
server.finishJob(job4, { ...refreshed, updatedAt: '2026-12-20T15:20:00.000Z' })
await advance(900)
assert.equal(hitCards()[0].props.analysis.status, 'done')
assert.ok(text().includes('「哈利」的人物档案已保存'), 'the first character completes in the background afterwards')
assert.equal(countText('「哈利」的人物档案已保存'), 1, 'one notice for the first character')
assert.equal(timers.size, 0, 'all concurrent jobs settled and polling stopped')

// ── 7. Host lost the job (DSH restart/plugin reload): stop waiting, show it ─
searchFor('哈利'); await settle()
const gate6 = deferred(); analyzeGate = gate6
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
gate6.resolve(); analyzeGate = null
await settle()
const job6 = server.currentJob.id
assert.equal(hitCards()[0].props.analysis.status, 'running')
server.jobs = [] // the host process restarted: it no longer knows this running job
const statusBeforeLost = calls.filter((c) => c.action === 'analysis-status').length
await advance(900)
assert.equal(hitCards()[0].props.analysis.status, 'error', 'a running job missing from a full status snapshot becomes an error')
assert.equal(hitCards()[0].props.analysis.error.code, 'ANALYSIS_JOB_LOST')
assert.equal(timers.size, 0, 'polling stops after the lost job is reconciled')
await advance(5000)
assert.equal(calls.filter((c) => c.action === 'analysis-status').length, statusBeforeLost + 1, 'no infinite polling for a lost job')
assert.ok(text().includes('「罗恩」的人物档案已保存'), 'other finished notices stay available')

const gate7 = deferred(); analyzeGate = gate7
hitCards()[0].props.onAnalyze()
await new Promise((r) => setImmediate(r))
gate7.resolve(); analyzeGate = null
await settle()
const job7 = server.currentJob.id
assert.notEqual(job7, job6)
server.finishJob(job7, { ...refreshed, updatedAt: '2026-12-20T15:30:00.000Z' })
await advance(900)
assert.equal(hitCards()[0].props.analysis.status, 'done', 'retrying after a lost job works')
assert.equal(timers.size, 0)

console.log('client flow harness passed:', { analyzeCalls: calls.filter((c) => c.action === 'analyze').length, statusCalls: calls.filter((c) => c.action === 'analysis-status').length, jobs: server.jobs.length })
