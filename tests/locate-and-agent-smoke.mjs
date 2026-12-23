// Local source locator, book resolution, agent tool and skill registration.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { API_BASE, apply } from '../index.js'
import { createLibrary } from '../lib/host/library.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const secondBytes = await fs.readFile(path.join(here, 'fixtures/second.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-locate-test-'))
const dataDir = path.join(tmp, 'data')
const rootDir = path.join(tmp, '书库')
let server
try {
  const library = createLibrary({ dataDir })
  await library.setRoot(rootDir)
  const imported = await library.importEpub(sampleBytes, 'sample.epub')
  const bookId = imported.book.id

  // 1. Short keyword: exact local hits in reading order, no model call.
  const keyword = await library.locate(bookId, '哈利', { limit: 3, radius: 50 })
  assert.equal(keyword.mode, 'keyword')
  assert.equal(keyword.approximate, false)
  assert.ok(keyword.total > 3, `all occurrences are counted (got ${keyword.total})`)
  assert.equal(keyword.hits.length, 3, 'only requested limit is returned')
  assert.equal(keyword.truncated, true)
  assert.deepEqual(keyword.hits.map((hit) => hit.order), [1, 2, 3])
  assert.equal(keyword.hits[0].chapterNumber, 1)
  assert.ok(keyword.hits[0].preview.match.includes('哈利'))
  assert.equal(keyword.hits[0].previewRadius, 50)
  assert.ok(keyword.hits[0].preview.before.length <= 50 && keyword.hits[0].preview.after.length <= 50)

  // 2. Exact pasted passage, including width/punctuation-insensitive form.
  const exactText = '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头。'
  const exact = await library.locate(bookId, exactText, { limit: 5, radius: 40 })
  assert.equal(exact.mode, 'passage')
  assert.equal(exact.total, 1)
  assert.equal(exact.hits.length, 1)
  assert.equal(exact.hits[0].chapterIndex, 0)
  assert.ok(exact.hits[0].preview.match.startsWith('清晨的雾还没散'))
  assert.equal(exact.hits[0].preview.match, '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头')
  assert.equal(exact.hits[0].start, 0, 'chapter text begins with the quoted sentence')
  const normalizedExact = await library.locate(bookId, '清晨的雾还没散 哈利波特提着一只旧皮箱走下码头', { radius: 30 })
  assert.equal(normalizedExact.total, 1, 'punctuation and middle-dot differences still match exactly')
  assert.equal(normalizedExact.hits[0].start, exact.hits[0].start)

  // 3. Approximate passage: an ellipsis marks omitted text, so align anchors and merge the pieces.
  const omitted = '清晨的雾还没散，……他今年十一岁，瘦小，额前有一道细细的伤疤。'
  const approx = await library.locate(bookId, omitted, { limit: 3, radius: 40 })
  assert.equal(approx.mode, 'approximate')
  assert.equal(approx.approximate, true)
  assert.ok(approx.total >= 1 && approx.total <= 3)
  const approxHit = approx.hits[0]
  assert.equal(approxHit.chapterIndex, 0)
  assert.ok(approxHit.coverage >= 70, `expected a strong approximate match, got ${approxHit.coverage}%`)
  assert.ok(approxHit.preview.match.includes('清晨的雾还没散'))
  assert.ok(approxHit.preview.match.includes('细细的伤疤'), 'both sides of the ellipsis belong to the located span')
  assert.equal(typeof approxHit.start, 'number')
  assert.ok(approxHit.end > approxHit.start)

  // 4. Missing text and empty input behave predictably; no scan or model fallback.
  const missing = await library.locate(bookId, '完全不存在的词甲乙丙丁', { limit: 3 })
  assert.equal(missing.total, 0)
  assert.equal(missing.mode, 'keyword')
  assert.equal(missing.hits.length, 0)
  await assert.rejects(() => library.locate(bookId, '……'), (error) => error.code === 'QUERY_EMPTY')
  await assert.rejects(() => library.locate(bookId, '甲'.repeat(12001)), (error) => error.code === 'QUERY_TOO_LONG')

  // 5. One book resolves automatically; two books require a reference and report candidates.
  assert.equal((await library.resolveBookReference(undefined)).id, bookId)
  assert.equal((await library.resolveBookReference('测试之书')).id, bookId)
  assert.equal((await library.resolveBookReference('测试作者')).id, bookId)
  await library.importEpub(secondBytes, 'second.epub')
  await assert.rejects(() => library.resolveBookReference(undefined), (error) => error.code === 'BOOK_REQUIRED' && error.message.includes(bookId))
  assert.equal((await library.resolveBookReference('测试之书')).id, bookId)
  await assert.rejects(() => library.resolveBookReference('完全不存在的书'), (error) => error.code === 'BOOK_NOT_FOUND')

  // 6. The real plugin entry registers the tool, `/epub` skill, HTTP route;
  // lookup never even asks for the LLM service.
  let route = null
  const registeredTools = new Map()
  let registeredSkill = null
  let llmLookups = 0
  const fakeCtx = {
    logger: { error() {} },
    webServer: { register(registration) { route = registration; return () => { route = null } } },
    tools: { register(tool) { registeredTools.set(tool.name, tool); return () => { registeredTools.delete(tool.name) } } },
    skills: { register(skill) { registeredSkill = skill; return () => { registeredSkill = null } } },
    get(name) { if (name === 'llm' || name === 'agentDefaultModel') llmLookups += 1; return undefined },
    effect(fn) { return fn() },
  }
  apply(fakeCtx, { dataDir })
  assert.ok(route, 'HTTP locator route registered')
  assert.equal(route.path, API_BASE)
  const registeredTool = registeredTools.get('epub_lookup')
  const contextTool = registeredTools.get('epub_reading_context')
  const readTool = registeredTools.get('epub_read_context')
  assert.ok(registeredTool, 'epub_lookup tool registered')
  assert.ok(contextTool, 'epub_reading_context tool registered')
  assert.ok(readTool, 'epub_read_context tool registered')
  assert.equal(registeredTool.name, 'epub_lookup')
  assert.deepEqual(registeredTool.parameters.required, [], 'query is optional when keywords are supplied')
  assert.ok(registeredTool.parameters.properties.keywords)
  assert.ok(registeredTool.parameters.properties.chapter)
  assert.ok(registeredTool.parameters.properties.chapterRange)
  assert.ok(registeredTool.parameters.properties.allowAhead)
  assert.deepEqual(readTool.parameters.required, [])
  assert.ok(readTool.parameters.properties.cursor && readTool.parameters.properties.chaptersBefore)
  assert.deepEqual(contextTool.parameters.properties.action.enum, ['get', 'set_book', 'set_progress', 'clear_progress'])
  assert.equal(registeredSkill.name, 'epub')
  assert.ok(registeredSkill.content.includes('epub_lookup'))
  assert.ok(registeredSkill.content.includes('epub_read_context'))
  assert.ok(registeredSkill.content.includes('keywords'))
  assert.ok(registeredSkill.content.includes('/epub'))
  assert.ok(registeredSkill.description.includes('本地 EPUB'))
  assert.equal(llmLookups, 0, 'registration alone does not resolve model services')

  const toolResult = await registeredTool.execute({ query: '哈利', kind: 'character', book: '测试之书', limit: 2, context: 120 })
  assert.equal(toolResult.kind, 'character')
  assert.equal(toolResult.mode, 'keyword')
  assert.equal(toolResult.book.id, bookId)
  assert.equal(toolResult.hits.length, 2)
  assert.equal(toolResult.previewRadius, 120)
  assert.equal(llmLookups, 0, 'local lookup never touches llm/defaultModel')
  const toolText = registeredTool.output.render({}, toolResult)[0].text
  assert.ok(toolText.includes('【EPUB 本地索引】'))
  assert.ok(toolText.includes('第一章 初到雾港'))
  assert.ok(toolText.includes('原文上下文：'))
  assert.ok(toolText.includes('原文命中 ' + toolResult.total + ' 处'))
  assert.ok(toolText.includes('本次显式指定了另一本书；聊天当前书籍没有改变'))
  const meta = registeredTool.output.presentationMeta({}, toolResult)
  assert.equal(meta.kind, 'character')
  assert.equal(meta.bookId, bookId)
  assert.equal(meta.query, '哈利')
  assert.equal(meta.mode, 'keyword')
  assert.equal(meta.firstHit.chapterIndex, toolResult.hits[0].chapterIndex)
  assert.equal(meta.firstHit.start, toolResult.hits[0].start)
  assert.ok(meta.firstHit.preview.match.includes('哈利'), 'chat card meta carries a compact first-hit preview')
  assert.equal(meta.firstHit.chapterNumber, toolResult.hits[0].chapterNumber)

  const toolApprox = await registeredTool.execute({ query: omitted, kind: 'text', book: bookId, limit: 1, context: 80 })
  assert.equal(toolApprox.kind, 'text')
  assert.equal(toolApprox.mode, 'approximate')
  assert.ok(toolApprox.hits[0].coverage >= 70)
  const approxRendered = registeredTool.output.render({}, toolApprox)[0].text
  assert.ok(approxRendered.includes('近似匹配'))
  assert.equal(registeredTool.output.presentationMeta({}, toolApprox).mode, 'approximate')
  assert.equal(llmLookups, 0, 'approximate locating also stays completely local')
  await assert.rejects(() => registeredTool.execute({ query: '   ' }), (error) => error.code === 'QUERY_REQUIRED')
  await assert.rejects(() => registeredTool.execute({ query: '甲'.repeat(6001) }), (error) => error.code === 'QUERY_TOO_LONG')

  // 7. Same operation over the real same-origin HTTP handler.
  server = http.createServer((req, res) => route.handler(req, res, { principal: { kind: 'owner' } }))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const response = await fetch(`${base}${API_BASE}/locate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-dsh-epub-search': '1' },
    body: JSON.stringify({ bookId, query: exactText, limit: 3 }),
  })
  const httpBody = await response.json()
  assert.equal(response.status, 200)
  assert.equal(httpBody.ok, true)
  assert.equal(httpBody.mode, 'passage')
  assert.equal(httpBody.total, 1)
  assert.equal(httpBody.hits[0].chapterNumber, 1)
  assert.equal(httpBody.hits[0].preview.match, '清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头')
  assert.equal(llmLookups, 0, 'HTTP lookup stays local too')

  console.log('source locator and agent integration tests passed:', {
    keywordTotal: keyword.total, exactMode: exact.mode, approxCoverage: approxHit.coverage, tool: registeredTool.name, skill: registeredSkill.name,
  })
} finally {
  if (server) await new Promise((resolve) => server.close(resolve))
  await fs.rm(tmp, { recursive: true, force: true })
}
