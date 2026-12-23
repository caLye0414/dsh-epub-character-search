import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { API_BASE, apply } from '../index.js'
import { parseEpub } from '../lib/host/epub.js'
import { buildIndex, findOccurrences } from '../lib/host/search-index.js'
import { normalizeText } from '../lib/host/util.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const secondBytes = await fs.readFile(path.join(here, 'fixtures/second.epub'))

// ── Pure EPUB parsing ────────────────────────────────────────────────────────
const parsed = parseEpub(sampleBytes, { fallbackTitle: 'fallback' })
assert.equal(parsed.metadata.title, '测试之书：雾港来信')
assert.deepEqual(parsed.metadata.authors, ['测试作者'])
assert.equal(parsed.metadata.language, 'zh-CN')
assert.equal(parsed.metadata.publisher, '示例出版社')
assert.equal(parsed.metadata.description, '一本用于测试的示例书。')
assert.equal(parsed.chapters.length, 2)
assert.equal(parsed.chapters[0].title, '第一章 初到雾港')
assert.equal(parsed.chapters[1].title, '第二章 钟楼下的约定')
assert.ok(!parsed.chapters[0].text.startsWith('第一章 初到雾港'), 'heading is removed when it becomes the chapter title')
assert.ok(parsed.chapters[0].text.includes('哈利·波特提着一只旧皮箱'))
assert.ok(parsed.chapters[0].text.includes('“哈利，慢些走！”'), 'named entities are decoded')
assert.ok(!parsed.chapters[0].text.includes('脚本不应出现'), 'scripts are dropped')
assert.ok(!parsed.chapters[0].text.includes('注释不应出现'), 'comments are dropped')
assert.ok(!parsed.chapters[0].text.includes('wù'), 'ruby annotations are dropped')
assert.ok(parsed.chapters[0].text.includes('雾港的雾气常年不散。'))
assert.ok(parsed.chapters[1].text.includes('钟声正好响了三下。'), 'br becomes a line break')
// EPUB2 NCX table of contents and percent-encoded chapter hrefs.
const ncxBytes = await fs.readFile(path.join(here, 'fixtures/ncx.epub'))
const ncxParsed = parseEpub(ncxBytes, { fallbackTitle: 'fallback' })
assert.equal(ncxParsed.metadata.title, '旧式 EPUB 之书')
assert.deepEqual(ncxParsed.chapters.map((chapter) => chapter.title), ['序章 起点', '尾声 归途'])
assert.ok(ncxParsed.chapters[0].text.includes('主要人物叫作林舟'))
assert.ok(!ncxParsed.chapters[1].text.startsWith('尾声 归途'))
assert.deepEqual(normalizeText('哈利·波特'), normalizeText('哈利 波特'))
assert.deepEqual(normalizeText('ＨＡＲＲＹ'), 'harry')

// Index unit checks
const smallIndex = buildIndex([{ file: 'chapters/0001.txt', title: null, text: '哈利·波特与哈利波特，还有哈利。' }])
const found = findOccurrences(smallIndex, ['哈利波特'])
assert.equal(found.length, 2)
assert.equal(found[0].end - found[0].start, 5)
const overlaps = findOccurrences(smallIndex, ['哈利波特', '哈利'])
assert.equal(overlaps.length, 3, 'overlapping aliases at the same mention collapse into one occurrence')

// ── Library + HTTP behavior ──────────────────────────────────────────────────
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-host-test-'))
const dataDir = path.join(tmp, 'data')
const rootDir = path.join(tmp, '书库')
const backupRoot = path.join(tmp, '书库备份')
let server
let route

const llmState = {
  calls: 0,
  mode: 'good',
  profile: {
    name: '哈利·波特',
    aliases: ['哈利', '哈利波特', '小哈', '他', '不存在的别名'],
    identity: {
      summary: '十一岁的雾港少年；霍勒斯·格雷是雾港中学校长，也是哈利监护人的老朋友。',
      evidence: ['他今年十一岁', '格雷先生是雾港中学的校长，也是哈利的监护人的老朋友'],
    },
    appearance: {
      summary: '十一岁，瘦小，额前有一道细细的伤疤。',
      evidence: ['他今年十一岁，瘦小，额前有一道细细的伤疤'],
    },
    clothing: {
      summary: '后来换了一件灰色羊毛外套，口袋上缝着名字。',
      evidence: ['他换了一件灰色羊毛外套，口袋上缝着名字'],
    },
    personality: {
      summary: '有些腼腆，却十分固执。',
      evidence: ['他性格有些腼腆，却十分固执'],
    },
    relationships: [
      { target: '霍勒斯·格雷', relation: '监护人的老朋友与学校校长', evidence: ['格雷先生是雾港中学的校长，也是哈利的监护人的老朋友'] },
      { target: '不存在的人', relation: '伪造关系', evidence: ['原文没有这句话'] },
    ],
  },
}
const fakeLlm = {
  listProviders: () => [{ id: 'mock', name: 'Mock' }],
  listModels: async () => [{ id: 'mock-model', name: 'Mock Model' }],
  resolveModelInfo: async () => ({ context: { contextWindow: 128000 } }),
  async *stream(options) {
    llmState.calls += 1
    llmState.lastOptions = options
    if (llmState.mode === 'error') {
      yield { type: 'finish', reason: { kind: 'error', failure: { code: 'MISSING_CREDENTIAL', message: 'no key' } } }
      return
    }
    let text
    if (llmState.mode === 'garbage') text = '抱歉，我无法输出 JSON。'
    else if (llmState.mode === 'empty') text = ''
    else if (llmState.mode === 'fabricated') {
      text = JSON.stringify({
        name: '虚构人物',
        aliases: ['虚构'],
        identity: { summary: '这是一段没有原文依据的身份描述。', evidence: ['这本书里根本没有这句话'] },
        relationships: [],
      })
    } else {
      text = '```json\n' + JSON.stringify(llmState.profile) + '\n```'
    }
    yield { type: 'text-delta', index: 0, text }
    yield { type: 'finish', reason: { kind: 'stop' } }
  },
}
const fakeDefaultModel = { currentSelection: () => ({ provider: 'mock', model: 'mock-model' }) }
const disposers = []
const fakeCtx = {
  logger: { error() {} },
  webServer: {
    register(registration) {
      route = registration
      return () => { route = null }
    },
  },
  get(name) {
    if (name === 'llm') return fakeLlm
    if (name === 'agentDefaultModel') return fakeDefaultModel
    return undefined
  },
  effect(fn) {
    const dispose = fn()
    disposers.push(dispose)
    return dispose
  },
}

function mockPeer(kind = 'owner') {
  return { principal: { kind }, signal: new AbortController().signal }
}

async function post(action, payload, { header = '1', peer = mockPeer() } = {}) {
  const headers = { 'content-type': 'application/json' }
  if (header !== null) headers['x-dsh-epub-search'] = header
  const response = await fetch(`${base}${API_BASE}/${action}`, {
    method: 'POST', headers, body: JSON.stringify(payload ?? {}),
  })
  const body = await response.json()
  return { status: response.status, body }
}

async function upload(bytes, filename, peer = mockPeer()) {
  const response = await fetch(`${base}${API_BASE}/import`, {
    method: 'POST',
    headers: {
      'content-type': 'application/epub+zip',
      'x-dsh-epub-search': '1',
      'x-epub-filename': encodeURIComponent(filename),
    },
    body: bytes,
  })
  return { status: response.status, body: await response.json() }
}

async function waitForJob(jobId, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  let last = null
  while (Date.now() < deadline) {
    const status = await post('analysis-status', {})
    assert.equal(status.status, 200)
    last = status.body.jobs.find((job) => job.id === jobId) || null
    if (last && last.status !== 'running') return last
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`analysis job ${jobId} did not settle: ${JSON.stringify(last)}`)
}

let base = ''
let peerKind = 'owner'
try {
  apply(fakeCtx, { dataDir })
  assert.equal(route.kind, 'prefix')
  assert.equal(route.path, API_BASE)
  assert.equal(route.auth, 'required')
  server = http.createServer((req, res) => route.handler(req, res, mockPeer(peerKind)))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`

  let result = await post('state')
  assert.equal(result.status, 200)
  assert.equal(result.body.configured, false)
  assert.ok(result.body.suggestedRoot)
  assert.equal(llmState.calls, 0)

  // Authorization and client header checks.
  peerKind = 'guest'
  assert.equal((await post('state', {}, { peer: mockPeer('guest') })).status, 403)
  peerKind = 'owner'
  assert.equal((await post('state', {}, { header: null })).status, 400)
  assert.equal((await fetch(`${base}${API_BASE}/state`, { method: 'GET' })).status, 405)
  assert.equal((await post('state', {}, { peer: mockPeer('owner') })).status, 200)

  // Configure root.
  result = await post('settings', { libraryRoot: rootDir })
  assert.equal(result.status, 200)
  assert.equal(result.body.configured, true)
  assert.equal(result.body.libraryRoot, rootDir)
  assert.equal(result.body.rootExists, true)
  assert.deepEqual(result.body.books, [])
  result = await post('settings', { libraryRoot: 'relative/path' })
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'ROOT_NOT_ABSOLUTE')

  // Import + content dedupe.
  result = await upload(sampleBytes, 'sample.epub')
  assert.equal(result.status, 200, JSON.stringify(result.body))
  assert.equal(result.body.duplicate, false)
  const sampleId = result.body.book.id
  assert.equal(result.body.book.title, '测试之书：雾港来信')
  assert.equal(result.body.book.chapterCount, 2)
  assert.equal(result.body.book.indexStatus, 'ready')
  assert.equal(result.body.book.sourceFilename, 'sample.epub')
  result = await upload(sampleBytes, 'renamed-copy.epub')
  assert.equal(result.status, 200)
  assert.equal(result.body.duplicate, true)
  assert.equal(result.body.book.id, sampleId)
  result = await upload(secondBytes, 'second.epub')
  assert.equal(result.status, 200)
  assert.equal(result.body.duplicate, false)
  const secondId = result.body.book.id
  assert.notEqual(secondId, sampleId)
  result = await upload(Buffer.from('not an epub'), 'broken.epub')
  assert.equal(result.status, 422)
  assert.ok(result.body.error.code.startsWith('EPUB_'))

  const rootFolders = (await fs.readdir(rootDir, { withFileTypes: true })).filter((e) => e.isDirectory() && !e.name.startsWith('.'))
  assert.equal(rootFolders.length, 2, 'exactly one folder per unique book')
  const sampleDir = path.join(rootDir, sampleId)
  for (const relative of ['original.epub', 'book.json', 'chapters.json', 'chapters/0001.txt', 'chapters/0002.txt', 'index/search-index.json', 'characters']) {
    await fs.access(path.join(sampleDir, relative))
  }
  assert.deepEqual(await fs.readFile(path.join(sampleDir, 'original.epub')), sampleBytes, 'original EPUB is preserved byte for byte')
  const onDiskMeta = JSON.parse(await fs.readFile(path.join(sampleDir, 'book.json'), 'utf8'))
  assert.equal(onDiskMeta.epubHash.length, 64)
  assert.ok(!JSON.stringify(onDiskMeta).includes(rootDir), 'book records carry no absolute paths')

  result = await post('state')
  assert.equal(result.body.books.length, 2)
  assert.ok(result.body.books.every((book) => book.indexStatus === 'ready'))

  // Book, chapters, reading order.
  result = await post('book', { bookId: sampleId })
  assert.equal(result.status, 200)
  assert.equal(result.body.chapters.length, 2)
  assert.equal(result.body.chapters[0].title, '第一章 初到雾港')
  assert.equal(result.body.chapters[1].number, 2)
  assert.equal(result.body.index.status, 'ready')
  result = await post('chapter', { bookId: sampleId, chapterIndex: 1 })
  assert.equal(result.status, 200)
  assert.ok(result.body.text.includes('灰色羊毛外套'))
  assert.equal(result.body.prev, true)
  assert.equal(result.body.next, false)
  assert.equal((await post('chapter', { bookId: sampleId, chapterIndex: 99 })).status, 404)

  // Local search, preview and ordering.
  result = await post('search', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 200)
  const baselineTotal = result.body.total
  assert.ok(baselineTotal >= 5)
  assert.equal(result.body.hits.length, Math.min(10, baselineTotal))
  assert.equal(result.body.hits[0].first, true)
  assert.equal(result.body.hits[0].chapterNumber, 1)
  assert.ok(result.body.hits[0].chapterTitle === '第一章 初到雾港')
  assert.equal(result.body.hits[0].globalChar, result.body.hits[0].chapterChar)
  assert.ok(result.body.hits[0].preview.before.length > 0)
  assert.ok(result.body.hits[0].preview.after.length > 0)
  assert.ok(result.body.hits[0].preview.before.length <= 50)
  assert.ok(result.body.hits[0].preview.after.length <= 50)
  for (let i = 1; i < result.body.hits.length; i += 1) {
    const a = result.body.hits[i - 1]
    const b = result.body.hits[i]
    assert.ok(a.chapterIndex < b.chapterIndex || (a.chapterIndex === b.chapterIndex && a.start < b.start), 'hits are in reading order')
  }
  const firstHitBefore = result.body.hits[0]

  result = await post('search', { bookId: sampleId, query: '哈利波特' })
  assert.equal(result.status, 200)
  assert.ok(result.body.total >= 2)
  assert.ok(result.body.hits.some((hit) => hit.preview.match === '哈利·波特'), 'punctuation-insensitive query highlights the original punctuation')
  result = await post('search', { bookId: sampleId, query: '小哈' })
  assert.equal(result.body.total, 2)
  assert.equal(result.body.matchedProfiles.length, 0)
  result = await post('search', { bookId: secondId, query: '哈利' })
  assert.equal(result.body.total, 0, 'search is scoped to the selected book')
  result = await post('search', { bookId: sampleId, query: '   ' })
  assert.equal(result.status, 400)

  // Missing and corrupt index states, rebuild restores search.
  const indexFile = path.join(sampleDir, 'index', 'search-index.json')
  const goodIndex = await fs.readFile(indexFile, 'utf8')
  await fs.rm(indexFile)
  result = await post('search', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'INDEX_MISSING')
  result = await post('state')
  assert.equal(result.body.books.find((b) => b.id === sampleId).indexStatus, 'missing')
  result = await post('rebuild', { bookId: sampleId })
  assert.equal(result.status, 200)
  assert.equal(result.body.index.status, 'ready')
  result = await post('search', { bookId: sampleId, query: '哈利' })
  assert.equal(result.body.total, baselineTotal)
  assert.deepEqual(result.body.hits[0].preview, firstHitBefore.preview)

  await fs.writeFile(indexFile, '{ broken')
  result = await post('search', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 409)
  assert.equal(result.body.error.code, 'INDEX_CORRUPT')
  result = await post('rebuild', { bookId: sampleId })
  assert.equal(result.status, 200)
  assert.ok((await fs.readFile(indexFile, 'utf8')).length > goodIndex.length / 2)

  // No model calls happened on any path so far.
  assert.equal(llmState.calls, 0)
  result = await post('profiles', { bookId: sampleId })
  assert.equal(result.status, 200)
  assert.deepEqual(result.body.profiles, [])

  // Explicit AI analysis now runs as a host-owned background job: /analyze
  // returns its snapshot at once and /analysis-status reports progress.
  result = await post('analyze', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 200, JSON.stringify(result.body))
  const firstJob = result.body.job
  assert.ok(firstJob && typeof firstJob.id === 'string')
  assert.equal(firstJob.status, 'running')
  assert.equal(firstJob.bookId, sampleId)
  assert.equal(firstJob.query, '哈利')
  assert.equal(firstJob.bookTitle, '测试之书：雾港来信')
  assert.equal(firstJob.bookId, sampleId)
  let finishedJob = await waitForJob(firstJob.id)
  assert.equal(finishedJob.status, 'done', JSON.stringify(finishedJob))
  assert.equal(llmState.calls, 1)
  const profile = finishedJob.profile
  assert.equal(profile.name, '哈利·波特')
  assert.ok(profile.aliases.includes('哈利'))
  assert.ok(profile.aliases.includes('小哈'))
  assert.ok(!profile.aliases.includes('他'), 'pronoun aliases are filtered')
  assert.ok(!profile.aliases.includes('不存在的别名'), 'aliases absent from the book are filtered')
  assert.ok(profile.identity.summary.length > 0)
  assert.equal(profile.identity.evidence.length, 2)
  assert.ok(profile.appearance && profile.clothing && profile.personality)
  assert.equal(profile.relationships.length, 1, 'relationship without a verified quote is dropped')
  assert.equal(profile.relationships[0].target, '霍勒斯·格雷')
  assert.deepEqual(profile.analyzedFrom, ['哈利'])
  assert.equal(profile.analysis.provider, 'mock')
  assert.equal(profile.analysis.model, 'mock-model')
  assert.equal(profile.analysis.evidenceScope.mode, 'full')
  assert.ok(profile.analysis.evidenceScope.bookChars > 0)
  assert.ok(llmState.lastOptions.system.includes('只能依据'))
  assert.ok(llmState.lastOptions.messages[0].content[0].text.includes('测试之书：雾港来信'))
  const profileFile = path.join(sampleDir, 'characters', `${profile.id}.json`)
  const savedRaw = await fs.readFile(profileFile, 'utf8')
  assert.deepEqual(JSON.parse(savedRaw).identity, profile.identity)
  assert.ok(!savedRaw.includes(rootDir), 'profiles carry no absolute paths')
  assert.deepEqual(finishedJob.profile, JSON.parse(savedRaw), 'job snapshot reports the saved profile')
  assert.ok(finishedJob.evidenceScope && finishedJob.evidenceScope.evidenceChars > 0)
  result = await post('profiles', { bookId: sampleId })
  assert.equal(result.body.profiles.length, 1)
  result = await post('profiles', { bookId: secondId })
  assert.equal(result.body.profiles.length, 0, 'profiles are per book')

  // Searching by an alias of a saved profile expands to all analyzed names, locally.
  result = await post('search', { bookId: sampleId, query: '小哈' })
  assert.equal(result.status, 200)
  assert.equal(result.body.matchedProfiles.length, 1)
  assert.equal(result.body.matchedProfiles[0].id, profile.id)
  assert.ok(result.body.terms.includes('哈利'))
  assert.ok(result.body.terms.includes('哈利·波特'))
  assert.ok(result.body.total > 2, 'alias expansion finds other names of the analyzed character')
  const expandedTotal = result.body.total
  assert.equal(llmState.calls, 1, 'searching after analysis made no further model call')
  result = await post('search', { bookId: sampleId, query: '小哈' })
  const aliasFirst = result.body.hits[0]
  assert.equal(aliasFirst.chapterNumber, 1)
  assert.equal(aliasFirst.term, '哈利·波特', 'alias-expanded hits keep the readable original name for display')
  assert.equal(aliasFirst.preview.match, '哈利·波特')
  assert.ok(aliasFirst.preview.match.length >= 2)

  // Failed analysis never overwrites the saved profile and never invents data.
  llmState.mode = 'garbage'
  result = await post('analyze', { bookId: sampleId, query: '小哈', profileId: profile.id })
  assert.equal(result.status, 200)
  let failedJob = await waitForJob(result.body.job.id)
  assert.equal(failedJob.status, 'error')
  assert.equal(failedJob.error.code, 'AI_PARSE_FAILED')
  assert.equal(await fs.readFile(profileFile, 'utf8'), savedRaw)
  llmState.mode = 'fabricated'
  result = await post('analyze', { bookId: sampleId, query: '小哈', profileId: profile.id })
  assert.equal(result.status, 200)
  failedJob = await waitForJob(result.body.job.id)
  assert.equal(failedJob.status, 'error')
  assert.equal(failedJob.error.code, 'AI_NO_EVIDENCE')
  assert.equal(await fs.readFile(profileFile, 'utf8'), savedRaw)
  llmState.mode = 'error'
  result = await post('analyze', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 200)
  failedJob = await waitForJob(result.body.job.id)
  assert.equal(failedJob.status, 'error')
  assert.equal(failedJob.error.code, 'AI_FAILED')
  assert.ok(failedJob.error.message.includes('凭据'))
  assert.equal(await fs.readFile(profileFile, 'utf8'), savedRaw)
  llmState.mode = 'empty'
  result = await post('analyze', { bookId: sampleId, query: '哈利' })
  assert.equal(result.status, 200)
  failedJob = await waitForJob(result.body.job.id)
  assert.equal(failedJob.status, 'error')
  assert.equal(failedJob.error.code, 'AI_EMPTY')
  assert.equal(llmState.calls, 5)
  llmState.mode = 'good'

  // Bad analyze input is rejected before a job is created; job rows can be
  // filtered by book and failures never replace the last good profile job.
  result = await post('analyze', { bookId: sampleId, query: '   ' })
  assert.equal(result.status, 400)
  assert.equal(result.body.error.code, 'QUERY_REQUIRED')
  result = await post('analyze', { bookId: 'missing-book', query: '哈利' })
  assert.equal(result.status, 404)
  assert.equal(result.body.error.code, 'BOOK_NOT_FOUND')
  result = await post('analysis-status', {})
  assert.equal(result.status, 200)
  assert.equal(result.body.jobs.length, 5)
  assert.ok(result.body.jobs.some((job) => job.id === firstJob.id && job.status === 'done'))
  assert.ok(result.body.jobs.filter((job) => job.status === 'error').length >= 4)
  result = await post('analysis-status', { bookId: secondId })
  assert.equal(result.status, 200)
  assert.deepEqual(result.body.jobs, [], 'another book has no analysis jobs')

  // Moving the whole book folder to another library root keeps index and profiles working.
  await fs.mkdir(backupRoot, { recursive: true })
  await fs.rename(sampleDir, path.join(backupRoot, sampleId))
  result = await post('settings', { libraryRoot: backupRoot })
  assert.equal(result.status, 200)
  assert.equal(result.body.books.length, 1)
  assert.equal(result.body.books[0].id, sampleId)
  assert.equal(result.body.books[0].indexStatus, 'ready')
  assert.equal(result.body.books[0].profileCount, 1)
  result = await post('search', { bookId: sampleId, query: '小哈' })
  assert.equal(result.status, 200)
  assert.equal(result.body.matchedProfiles.length, 1)
  assert.equal(result.body.total, expandedTotal)
  result = await post('profiles', { bookId: sampleId })
  assert.equal(result.body.profiles[0].name, '哈利·波特')
  result = await post('chapter', { bookId: sampleId, chapterIndex: 0 })
  assert.equal(result.status, 200)
  assert.ok(result.body.text.includes('哈利·波特'))

  // Unrelated folders are reported, not deleted or treated as books.
  await fs.mkdir(path.join(backupRoot, '随手放的文件夹'))
  result = await post('state')
  assert.equal(result.body.books.length, 1)
  assert.equal(result.body.warnings.length, 1)
  assert.equal(result.body.warnings[0].folder, '随手放的文件夹')

  // Teardown removes only the route registered by this plugin.
  assert.equal(disposers.length, 1)
  disposers[0]()
  assert.equal(route, null)
  console.log('host smoke tests passed:', {
    baselineHits: baselineTotal,
    expandedHits: expandedTotal,
    modelCalls: llmState.calls,
  })
} finally {
  if (server) await new Promise((resolve) => server.close(resolve))
  await fs.rm(tmp, { recursive: true, force: true })
}
