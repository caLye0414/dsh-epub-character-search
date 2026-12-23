// Host-side background AI analysis jobs: /analyze creates a job that outlives
// the HTTP exchange, several characters can run at once, the same character is
// deduplicated while in flight, and /analysis-status reconnects after a reload.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { API_BASE, createEpubSearchHandler } from '../index.js'
import { createAnalysisJobManager } from '../lib/host/analysis-jobs.js'
import { createLibrary } from '../lib/host/library.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-analysis-jobs-'))
const dataDir = path.join(tmp, 'data')
const rootDir = path.join(tmp, '书库')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitUntil(predicate, label, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await predicate()) return
    await sleep(10)
  }
  throw new Error(`timed out waiting for ${label}`)
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function abortable(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then((value) => { signal.removeEventListener('abort', onAbort); resolve(value) }, (error) => { signal.removeEventListener('abort', onAbort); reject(error) })
  })
}

// ── Controllable fake model ──────────────────────────────────────────────────
const model = {
  calls: 0,
  gates: new Map(),
  modes: new Map(),
  defaultMode: 'good',
  records: [],
}
function promptQuery(options) {
  const text = options?.messages?.[0]?.content?.[0]?.text || ''
  const match = /用户输入的待分析人物称呼：([^\n]+)/.exec(text)
  return match ? match[1].trim() : ''
}
const fakeLlm = {
  listProviders: () => [{ id: 'mock', name: 'Mock' }],
  listModels: async () => [{ id: 'mock-model', name: 'Mock Model' }],
  resolveModelInfo: async () => ({ context: { contextWindow: 128000 } }),
  async *stream(options) {
    model.calls += 1
    const query = promptQuery(options)
    const record = { query, aborted: false, signal: options.signal }
    model.records.push(record)
    if (options.signal) {
      if (options.signal.aborted) record.aborted = true
      else options.signal.addEventListener('abort', () => { record.aborted = true }, { once: true })
    }
    const gate = model.gates.get(query)
    if (gate) await abortable(gate, options.signal)
    else await abortable(sleep(10), options.signal)
    const mode = model.modes.get(query) || model.defaultMode
    if (mode === 'error') {
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'MISSING_CREDENTIAL', message: 'no key' } } }
      return
    }
    if (mode === 'garbage') {
      yield { type: 'text-delta', index: 0, text: '这不是 JSON。' }
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    const name = query.includes('格雷') ? '霍勒斯·格雷' : '哈利·波特'
    const profile = {
      name,
      aliases: [query],
      identity: { summary: `${name} 的身份摘要。`, evidence: ['格雷先生是雾港中学的校长，也是哈利的监护人的老朋友'] },
      appearance: { summary: '外貌摘要。', evidence: ['他今年十一岁，瘦小，额前有一道细细的伤疤'] },
      relationships: [],
    }
    const text = JSON.stringify(profile)
    yield { type: 'text-delta', index: 0, text: text.slice(0, 24) }
    yield { type: 'text-delta', index: 0, text: text.slice(24) }
    yield { type: 'finish', reason: { kind: 'stop' } }
  },
}
const fakeDefaultModel = { currentSelection: () => ({ provider: 'mock', model: 'mock-model' }) }
const logger = { error() {} }

const library = createLibrary({ dataDir })
await library.setRoot(rootDir)
const imported = await library.importEpub(sampleBytes, 'sample.epub')
const bookId = imported.book.id

const manager = createAnalysisJobManager({ library, getLlm: () => fakeLlm, getDefaultModel: () => fakeDefaultModel, logger })
const handler = createEpubSearchHandler({
  library,
  getLlm: () => fakeLlm,
  getDefaultModel: () => fakeDefaultModel,
  logger,
  analysisJobs: manager,
})

function mockPeer() {
  return { principal: { kind: 'owner' }, signal: new AbortController().signal }
}

let server
let base = ''
async function post(action, payload, { signal } = {}) {
  const response = await fetch(`${base}${API_BASE}/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-dsh-epub-search': '1' },
    body: JSON.stringify(payload ?? {}),
    signal,
  })
  return { status: response.status, body: await response.json() }
}

async function settle(jobId, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  let last = null
  while (Date.now() < deadline) {
    const result = await post('analysis-status', {})
    assert.equal(result.status, 200)
    last = result.body.jobs.find((job) => job.id === jobId) || null
    if (last && last.status !== 'running') return last
    await sleep(10)
  }
  throw new Error(`job ${jobId} did not settle: ${JSON.stringify(last)}`)
}

let extraServer
let extraBase = ''
let extraManager
try {
  server = http.createServer((req, res) => handler(req, res, mockPeer()))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`

  // ── 1. The job survives the client going away ──────────────────────────────
  const harryGate = deferred()
  model.gates.set('哈利', harryGate.promise)
  const clientAbort = new AbortController()
  let result = await post('analyze', { bookId, query: '哈利' }, { signal: clientAbort.signal })
  assert.equal(result.status, 200, JSON.stringify(result.body))
  const first = result.body.job
  assert.equal(first.status, 'running')
  assert.equal(first.query, '哈利')
  assert.equal(first.bookId, bookId)
  assert.equal(first.bookTitle, '测试之书：雾港来信')
  await waitUntil(() => model.calls === 1, 'the first model stream to start')
  assert.equal(model.records[0].query, '哈利')

  // Navigating away/searching another name closes the page connection and
  // drops this fetch. The host job must keep running regardless.
  clientAbort.abort()
  await sleep(80)
  assert.equal(model.records[0].aborted, false, 'client abort must not reach the model signal')
  let status = await post('analysis-status', { bookId })
  assert.equal(status.body.jobs.find((job) => job.id === first.id).status, 'running')

  harryGate.resolve()
  model.gates.delete('哈利')
  let finished = await settle(first.id)
  assert.equal(finished.status, 'done', JSON.stringify(finished))
  assert.equal(finished.profile.name, '哈利·波特')
  assert.equal(finished.profile.identity.summary, '哈利·波特 的身份摘要。')
  assert.equal(model.calls, 1)
  assert.equal(model.records[0].aborted, false)
  const savedHarry = JSON.parse(await fs.readFile(path.join(rootDir, bookId, 'characters', `${finished.profile.id}.json`), 'utf8'))
  assert.equal(savedHarry.name, '哈利·波特')
  assert.ok(finished.evidenceScope && finished.evidenceScope.evidenceChars > 0)

  // ── 2. Another character runs concurrently, and in-flight work is deduped ─
  const harryGate2 = deferred()
  const grayGate = deferred()
  model.gates.set('哈利', harryGate2.promise)
  model.gates.set('格雷', grayGate.promise)
  const secondHarry = (await post('analyze', { bookId, query: '哈利' })).body.job
  assert.equal(secondHarry.status, 'running')
  assert.notEqual(secondHarry.id, first.id, 'a finished job does not block a fresh re-analysis')
  await waitUntil(() => model.calls === 2, 'the second 哈利 stream')

  const grayJob = (await post('analyze', { bookId, query: '格雷' })).body.job
  assert.equal(grayJob.status, 'running')
  assert.notEqual(grayJob.id, secondHarry.id)
  await waitUntil(() => model.calls === 3, 'the 格雷 stream')
  assert.equal(model.records[1].aborted, false)
  assert.equal(model.records[2].aborted, false)

  // Same character again while its job is in flight: same job, no extra model call.
  const duplicate = (await post('analyze', { bookId, query: '哈利' })).body.job
  assert.equal(duplicate.id, secondHarry.id, 'a duplicate click reuses the running job')
  const spaced = (await post('analyze', { bookId, query: '哈 利' })).body.job
  assert.equal(spaced.id, secondHarry.id, 'name normalisation also dedupes the running job')
  assert.equal(model.calls, 3, 'in-flight duplicates never call the model twice')

  // Finish the second character first; the first one is still running.
  grayGate.resolve()
  model.gates.delete('格雷')
  const grayDone = await settle(grayJob.id)
  assert.equal(grayDone.status, 'done')
  assert.equal(grayDone.profile.name, '霍勒斯·格雷')
  assert.equal(manager.get(secondHarry.id).status, 'running', 'finishing one character does not affect the other')
  let profiles = (await library.listProfiles(bookId)).profiles
  assert.deepEqual(profiles.map((profile) => profile.name).sort(), ['哈利·波特', '霍勒斯·格雷'].sort(), 'both profiles are saved when each job finishes')

  harryGate2.resolve()
  model.gates.delete('哈利')
  const harryDone = await settle(secondHarry.id)
  assert.equal(harryDone.status, 'done')
  assert.equal(harryDone.profile.id, finished.profile.id, 're-analysis updates the same profile id')

  // A saved profile re-analysis started with an alias is the same in-flight job.
  const aliasGate = deferred()
  model.gates.set('小哈', aliasGate.promise)
  const aliasJob = (await post('analyze', { bookId, query: '小哈', profileId: finished.profile.id })).body.job
  await waitUntil(() => model.calls === 4, 'the alias re-analysis stream')
  const sameProfile = (await post('analyze', { bookId, query: '哈利', profileId: finished.profile.id })).body.job
  assert.equal(sameProfile.id, aliasJob.id, 'the same saved profile is deduped via profileId even with another alias')
  assert.equal(model.calls, 4)
  aliasGate.resolve()
  model.gates.delete('小哈')
  assert.equal((await settle(aliasJob.id)).status, 'done')

  // ── 3. A failed job is observable and retry starts a fresh job ─────────────
  model.modes.set('哈利', 'error')
  const doomed = (await post('analyze', { bookId, query: '哈利' })).body.job
  const doomedDone = await settle(doomed.id)
  assert.equal(doomedDone.status, 'error')
  assert.equal(doomedDone.error.code, 'AI_FAILED')
  assert.ok(doomedDone.error.message.includes('凭据'))
  assert.ok(doomedDone.finishedAt)
  model.modes.delete('哈利')
  const retry = (await post('analyze', { bookId, query: '哈利' })).body.job
  assert.notEqual(retry.id, doomed.id, 'retry after an error creates a new job')
  const retryDone = await settle(retry.id)
  assert.equal(retryDone.status, 'done')

  model.modes.set('哈利', 'garbage')
  const garbage = (await post('analyze', { bookId, query: '哈利' })).body.job
  const garbageDone = await settle(garbage.id)
  assert.equal(garbageDone.status, 'error')
  assert.equal(garbageDone.error.code, 'AI_PARSE_FAILED')
  model.modes.delete('哈利')

  // ── 4. Status snapshots list newest last and filter by book ────────────────
  status = await post('analysis-status', { bookId })
  assert.equal(status.status, 200)
  assert.ok(status.body.jobs.length >= 7)
  assert.ok(status.body.jobs.every((job) => job.bookId === bookId))
  assert.ok(status.body.jobs.every((job) => job.status !== 'running'))
  for (let index = 1; index < status.body.jobs.length; index += 1) {
    assert.ok(status.body.jobs[index - 1].startedAt <= status.body.jobs[index].startedAt, 'jobs list oldest first')
  }
  assert.ok(status.body.jobs.some((job) => job.id === garbage.id && job.status === 'error'))
  assert.deepEqual((await post('analysis-status', { bookId: 'other-book' })).body.jobs, [])
  assert.equal((await post('analysis-status', {})).body.jobs.length, status.body.jobs.length)

  // ── 4b. Two simultaneous POSTs for one character create one job ────────────
  const raceGate = deferred()
  model.gates.set('格雷', raceGate.promise)
  const callsBeforeRace = model.calls
  const [raceA, raceB] = await Promise.all([
    post('analyze', { bookId, query: '格雷' }),
    post('analyze', { bookId, query: ' 格雷 ' }),
  ])
  assert.equal(raceA.status, 200, JSON.stringify(raceA.body))
  assert.equal(raceB.status, 200, JSON.stringify(raceB.body))
  assert.equal(raceA.body.job.id, raceB.body.job.id, 'concurrent start requests are deduplicated atomically')
  await waitUntil(() => model.calls === callsBeforeRace + 1, 'the single raced model stream')
  await sleep(80)
  assert.equal(model.calls, callsBeforeRace + 1, 'the race did not start a second model call')
  const racedList = (await post('analysis-status', { bookId })).body.jobs.filter((job) => job.query === '格雷' && job.status === 'running')
  assert.equal(racedList.length, 1, 'only one running job exists for the raced character')
  raceGate.resolve()
  model.gates.delete('格雷')
  assert.equal((await settle(raceA.body.job.id)).status, 'done')
  assert.equal(model.calls, callsBeforeRace + 1, 'the raced job finished with one model call')

  // ── 5. A status response can reconnect a freshly loaded page ───────────────
  // (The page was gone for the whole run; a new status call still sees every job.)
  const reconnect = await post('analysis-status', {})
  assert.ok(reconnect.body.jobs.some((job) => job.id === retry.id && job.status === 'done' && job.profile.name === '哈利·波特'))

  // ── 6. Manager retention: finished rows expire, running rows never do ──────
  let clock = Date.now()
  const clocked = createAnalysisJobManager({
    library,
    getLlm: () => fakeLlm,
    getDefaultModel: () => fakeDefaultModel,
    logger,
    now: () => clock,
    retentionMs: 1000,
    maxJobs: 2,
  })
  const retained = await clocked.start({ bookId, query: '格雷' })
  await waitUntil(() => clocked.get(retained.id).status === 'done', 'the clocked job to finish')
  assert.equal(clocked.list().length, 1)
  clock += 500
  assert.equal(clocked.list().length, 1, 'a recent finished job stays listable')
  clock += 2000
  assert.equal(clocked.list().length, 0, 'an expired finished job is pruned')
  clocked.dispose()

  // ── 7. Dispose aborts the model stream (plugin unload only) ────────────────
  const disposeGate = deferred()
  const slowLlm = {
    ...fakeLlm,
    async *stream(options) {
      model.calls += 1
      const record = { query: promptQuery(options), aborted: false, tag: 'dispose' }
      model.records.push(record)
      options.signal?.addEventListener('abort', () => { record.aborted = true }, { once: true })
      await abortable(disposeGate.promise, options.signal)
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  extraManager = createAnalysisJobManager({ library, getLlm: () => slowLlm, getDefaultModel: () => fakeDefaultModel, logger })
  const doomedByDispose = await extraManager.start({ bookId, query: '格雷' })
  await waitUntil(() => model.records[model.records.length - 1]?.tag === 'dispose', 'dispose test stream')
  const beforeCalls = model.calls
  extraManager.dispose()
  await waitUntil(() => extraManager.get(doomedByDispose.id).status === 'error', 'disposed job error state')
  assert.equal(extraManager.get(doomedByDispose.id).error.code, 'AI_ABORTED')
  assert.equal(model.records[model.records.length - 1].tag === 'dispose' && model.records[model.records.length - 1].aborted, true)
  assert.equal(model.calls, beforeCalls)
  await assert.rejects(() => extraManager.start({ bookId, query: '哈利' }), (error) => error.code === 'PLUGIN_UNLOADING')
  disposeGate.resolve()

  // ── 8. A synchronous book-lookup throw must not poison the pending key ────
  let throwSync = true
  let releaseBook = null
  const probeLibrary = {
    getBook() {
      if (throwSync) throw new Error('sync-boom')
      return new Promise((resolve) => { releaseBook = resolve })
    },
  }
  const probeManager = createAnalysisJobManager({ library: probeLibrary, getLlm: () => fakeLlm, getDefaultModel: () => fakeDefaultModel, logger })
  await assert.rejects(() => probeManager.start({ bookId, query: '哈利' }), /sync-boom/)
  throwSync = false
  const secondStart = probeManager.start({ bookId, query: '哈利' })
  let secondSettled = false
  secondStart.then(() => { secondSettled = true }, () => { secondSettled = true })
  await sleep(30)
  assert.equal(secondSettled, false, 'a synchronous lookup throw does not leave a rejected pending entry behind')
  releaseBook({ book: { title: '探针之书' } })
  const probeJob = await secondStart
  await waitUntil(() => probeManager.get(probeJob.id)?.status === 'error', 'probe job error state')
  assert.equal(probeManager.get(probeJob.id).error.code, 'INTERNAL_ERROR', 'unexpected library failures are captured in the job')
  probeManager.dispose()

  console.log('analysis jobs smoke tests passed:', { modelCalls: model.calls, jobsListed: status.body.jobs.length })
} finally {
  manager.dispose()
  if (extraManager) extraManager.dispose()
  if (server) await new Promise((resolve) => server.close(resolve))
  if (extraServer) await new Promise((resolve) => extraServer.close(resolve))
  await fs.rm(tmp, { recursive: true, force: true })
}
