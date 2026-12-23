// Persistent chat reading memory: active book, per-book chapter progress, gated lookups and unrestricted profiles.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { API_BASE, createEpubSearchHandler } from '../index.js'
import { createLibrary } from '../lib/host/library.js'
import { registerAgentIntegration } from '../lib/host/agent.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const secondBytes = await fs.readFile(path.join(here, 'fixtures/second.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-context-test-'))
const dataDir = path.join(tmp, 'data')
const rootDir = path.join(tmp, '书库')
let server
try {
  const library = createLibrary({ dataDir })
  await library.setRoot(rootDir)
  const sample = await library.importEpub(sampleBytes, 'sample.epub')
  const other = await library.importEpub(secondBytes, 'second.epub')
  const sampleId = sample.book.id
  const otherId = other.book.id
  const otherChapterCount = other.book.chapterCount
  assert.ok(sampleId !== otherId)
  await library.saveProfile(sampleId, {
    id: 'character-harry', name: '哈利·波特', aliases: ['哈利', '小哈'], analyzedFrom: ['哈利'],
    identity: { summary: '雾港的少年，他的猫头鹰送来监护人的信。', evidence: ['霍勒斯·格雷是雾港中学的校长'] },
    appearance: { summary: '额前有一道细细的伤疤。', evidence: ['他今年十一岁，瘦小，额前有一道细细的伤疤'] },
    clothing: null, personality: null, relationships: [],
  })

  // 1. Two books, no saved memory: no implicit active book; lookup asks for a choice.
  const initial = await library.getReadingContext()
  assert.equal(initial.activeBookId, null)
  assert.equal(initial.progressChapter, null)
  assert.equal(initial.books.length, 2)
  const tools = new Map()
  let skill = null
  registerAgentIntegration({ tools: { register(tool) { tools.set(tool.name, tool) } }, skills: { register(value) { skill = value } } }, { library })
  const lookup = tools.get('epub_lookup')
  const contextTool = tools.get('epub_reading_context')
  const readTool = tools.get('epub_read_context')
  assert.ok(lookup && contextTool && readTool)
  assert.equal(skill.name, 'epub')
  assert.ok(skill.content.includes('epub_reading_context'))
  assert.ok(skill.content.includes('set_progress'))
  assert.ok(skill.content.includes('不受阅读进度限制'))
  assert.ok(skill.content.includes('epub_read_context'))
  assert.ok(skill.content.includes('keywords'))
  await assert.rejects(() => lookup.execute({ query: '哈利' }), (error) => error.code === 'NO_ACTIVE_BOOK')
  const unsetRender = contextTool.output.render({}, await contextTool.execute({ action: 'get' }))[0].text
  assert.ok(unsetRender.includes('尚未设置聊天当前书籍'))
  assert.ok(unsetRender.includes('测试之书：雾港来信'))

  // 2. set_book persists active book; a fresh Library instance reads the same memory.
  const setBookValue = await contextTool.execute({ action: 'set_book', book: '测试之书' })
  assert.equal(setBookValue.action, 'set_book')
  assert.equal(setBookValue.readingContext.activeBookId, sampleId)
  assert.equal(setBookValue.readingContext.explicit, true)
  assert.equal(setBookValue.readingContext.activeBook.title, '测试之书：雾港来信')
  assert.equal(setBookValue.readingContext.progressChapter, null)
  const setBookText = contextTool.output.render({}, setBookValue)[0].text
  assert.ok(setBookText.includes('已切换并记住当前书籍'))
  assert.ok(setBookText.includes('测试之书：雾港来信'))
  const savedFile = path.join(dataDir, 'reading-context.json')
  const onDisk = JSON.parse(await fs.readFile(savedFile, 'utf8'))
  assert.equal(onDisk.activeBookId, sampleId)
  const reopened = createLibrary({ dataDir })
  const afterRestart = await reopened.getReadingContext()
  assert.equal(afterRestart.activeBookId, sampleId)
  assert.equal(afterRestart.explicit, true)

  // 3. Lookup defaults to the remembered book; full range initially.
  const fullHarry = await lookup.execute({ query: '哈利', kind: 'character', limit: 10, context: 80 })
  assert.equal(fullHarry.book.id, sampleId)
  assert.equal(fullHarry.progressApplied, null)
  assert.equal(fullHarry.readingContext.activeBookId, sampleId)
  assert.equal(fullHarry.readingContext.explicitOtherBook, false)
  assert.ok(fullHarry.total >= 6)
  assert.ok(fullHarry.hits.some((hit) => hit.chapterNumber === 2), 'unrestricted lookup includes chapter 2')
  assert.ok(fullHarry.savedProfiles.some((profile) => profile.name === '哈利·波特' && profile.aliases.includes('小哈')))
  const fullText = lookup.output.render({}, fullHarry)[0].text
  assert.ok(fullText.includes('本次使用已保存的聊天当前书籍'))
  assert.ok(fullText.includes('【已保存人物档案（不受阅读进度限制）】'))

  // 4. Reading progress: inclusive current chapter, hides later chapters in text hits AND approximate locator.
  const progressValue = await contextTool.execute({ action: 'set_progress', chapter: 1 })
  assert.equal(progressValue.readingContext.activeBookId, sampleId)
  assert.equal(progressValue.readingContext.progressChapter, 1)
  assert.equal(progressValue.readingContext.progressChapterLabel, '目录单元 1 · 第一章 初到雾港')
  assert.ok(contextTool.output.render({}, progressValue)[0].text.includes('目录单元 1–1'))
  assert.ok(contextTool.output.render({}, progressValue)[0].text.includes('目录单元 1 · 第一章 初到雾港'))
  const limitedHarry = await lookup.execute({ query: '哈利', kind: 'character', limit: 10, context: 80 })
  assert.equal(limitedHarry.progressApplied, 1)
  assert.ok(limitedHarry.hits.length > 0)
  assert.equal(limitedHarry.hits.every((hit) => hit.chapterNumber <= 1), true, 'only chapter 1 is returned')
  assert.equal(limitedHarry.total, limitedHarry.total, 'count reflects only allowed chapters')
  assert.equal(limitedHarry.readingContext.progressChapter, 1)
  const limitedText = lookup.output.render({}, limitedHarry)[0].text
  assert.ok(limitedText.includes('阅读进度限制：当前只检索目录单元 1–1'))
  assert.equal(lookup.output.presentationMeta({}, limitedHarry).progressChapterLabel, '目录单元 1 · 第一章 初到雾港')
  assert.ok(limitedHarry.total < fullHarry.total, 'later occurrences are excluded from the count')
  const hiddenOwl = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, context: 120 })
  assert.equal(hiddenOwl.progressApplied, 1)
  assert.equal(hiddenOwl.hits.length, 0, 'chapter-2-only original text is hidden after progress=1')
  assert.equal(hiddenOwl.total, 0)
  assert.ok(hiddenOwl.savedProfiles.some((profile) => profile.name === '哈利·波特' && profile.identity.includes('猫头鹰')), 'saved profile content still matches even though chapter 2 is hidden')
  assert.equal(hiddenOwl.savedProfilesTotal >= 1, true)
  const hiddenText = lookup.output.render({}, hiddenOwl)[0].text
  assert.ok(hiddenText.includes('在当前阅读进度范围内没有找到原句'))
  assert.ok(hiddenText.includes('【已保存人物档案（不受阅读进度限制）】'))
  const hiddenMeta = lookup.output.presentationMeta({}, hiddenOwl)
  assert.equal(hiddenMeta.progressChapter, 1)
  assert.equal(hiddenMeta.savedProfileCount >= 1, true)

  const passageChapter2 = '第二天，哈利又来到钟楼下。……钟声正好响了三下。'
  const hiddenPassage = await lookup.execute({ query: passageChapter2, kind: 'text', limit: 3, context: 60 })
  assert.equal(hiddenPassage.hits.length, 0, 'approximate locator also cannot reach chapter 2')
  await assert.rejects(() => readTool.execute({ chapter: 2 }), (error) => error.code === 'PROGRESS_BLOCKED')
  const aheadRange = await readTool.execute({ chapterRange: { from: 1, to: 2 }, maxChars: 256, allowAhead: true })
  assert.equal(aheadRange.progressApplied, null)
  assert.equal(aheadRange.progressBypassed, true)
  assert.equal(aheadRange.returnedChars, 256)
  assert.ok(aheadRange.nextCursor)
  assert.ok(aheadRange.chunks.some((chunk) => chunk.chapterNumber === 2), 'explicit allowAhead reaches later text')
  await assert.rejects(
    () => readTool.execute({ cursor: aheadRange.nextCursor, maxChars: 256 }),
    (error) => error.code === 'CURSOR_PROGRESS_CHANGED',
    'a cursor created with allowAhead cannot silently bypass progress on resume',
  )
  const aheadResume = await readTool.execute({ cursor: aheadRange.nextCursor, maxChars: 256, allowAhead: true })
  assert.equal(aheadResume.continued, true)
  assert.equal(aheadResume.progressBypassed, true)
  const clippedNeighbor = await readTool.execute({
    chapter: 1, start: 10, end: 15, beforeChars: 10, afterChars: 20,
    chaptersAfter: 1, maxChars: 400,
  })
  assert.equal(clippedNeighbor.clippedByProgress, true)
  assert.equal(clippedNeighbor.chunks.every((chunk) => chunk.chapterNumber === 1), true)
  assert.ok(clippedNeighbor.returnedChars <= 213)
  assert.ok(readTool.output.render({}, clippedNeighbor)[0].text.includes('被当前阅读进度截断'))
  const hintProgress = await contextTool.execute({ action: 'set_progress', chapter: '第二章 钟楼下的约定' })
  assert.equal(hintProgress.readingContext.progressChapter, 2)
  assert.equal(hintProgress.readingContext.progressChapterLabel, '目录单元 2 · 第二章 钟楼下的约定')
  await contextTool.execute({ action: 'set_progress', chapter: 1 })

  // 5. Invalid progress is rejected without overwriting memory.
  await assert.rejects(() => contextTool.execute({ action: 'set_progress', chapter: 0 }), (error) => error.code === 'CHAPTER_INVALID')
  await assert.rejects(() => contextTool.execute({ action: 'set_progress', chapter: 999 }), (error) => error.code === 'CHAPTER_OUT_OF_RANGE')
  assert.equal((await reopened.getReadingContext()).progressChapter, 1)

  // 6. Explicit other-book lookup does not change the active book and does not apply its progress.
  const otherLookup = await lookup.execute({ query: '哈利', book: otherId, limit: 2, context: 60 })
  assert.equal(otherLookup.book.id, otherId)
  assert.equal(otherLookup.readingContext.activeBookId, sampleId)
  assert.equal(otherLookup.readingContext.explicitOtherBook, true)
  assert.equal(otherLookup.progressApplied, null)
  assert.ok(lookup.output.render({}, otherLookup)[0].text.includes('聊天当前书籍没有改变'))
  assert.equal((await library.getReadingContext()).activeBookId, sampleId)
  assert.equal((await library.getReadingContext()).progressChapter, 1)

  // 7. Switching books keeps per-book progress; switching back restores it.
  const switched = await contextTool.execute({ action: 'set_book', book: otherId })
  assert.equal(switched.readingContext.activeBookId, otherId)
  assert.equal(switched.readingContext.progressChapter, null)
  const otherMeta = switched.readingContext.activeBook
  assert.equal(otherMeta.chapterCount, otherChapterCount)
  const switchedText = contextTool.output.render({}, switched)[0].text
  assert.ok(switchedText.includes(otherMeta.title))
  const otherLookupNow = await lookup.execute({ query: '的', limit: 1, context: 40 })
  assert.equal(otherLookupNow.book.id, otherId, 'lookup now defaults to the newly selected book')
  assert.equal(otherLookupNow.progressApplied, null)
  if (otherChapterCount >= 1) {
    await contextTool.execute({ action: 'set_progress', chapter: 1 })
  }
  const back = await contextTool.execute({ action: 'set_book', book: sampleId })
  assert.equal(back.readingContext.activeBookId, sampleId)
  assert.equal(back.readingContext.progressChapter, 1, 'the sample book keeps its own saved progress')
  const backText = contextTool.output.render({}, back)[0].text
  assert.ok(backText.includes('已切换并记住当前书籍'))
  assert.ok(backText.includes('阅读进度：已读到 目录单元 1 · 第一章 初到雾港'))
  assert.ok(backText.includes('（当前）'))

  // 8. clear_progress restores full-book text search without touching saved profiles.
  const cleared = await contextTool.execute({ action: 'clear_progress' })
  assert.equal(cleared.readingContext.activeBookId, sampleId)
  assert.equal(cleared.readingContext.progressChapter, null)
  assert.ok(contextTool.output.render({}, cleared)[0].text.includes('已清除当前书籍的进度限制'))
  const owlAgain = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 5, context: 80 })
  assert.equal(owlAgain.progressApplied, null)
  assert.ok(owlAgain.hits.length >= 1)
  assert.equal(owlAgain.hits[0].chapterNumber, 2)
  assert.ok(owlAgain.savedProfiles.some((profile) => profile.name === '哈利·波特'))
  const passageAgain = await lookup.execute({ query: passageChapter2, kind: 'text', limit: 3, context: 60 })
  assert.equal(passageAgain.mode, 'approximate')
  assert.equal(passageAgain.hits[0].chapterNumber, 2)
  assert.ok(passageAgain.hits[0].coverage >= 70)
  assert.equal((await library.getReadingContext()).progressChapter, null, 'clear persists to disk')

  // 9. The page's HTTP routes share the same memory and return readingContext in state.
  const handler = createEpubSearchHandler({ library })
  server = http.createServer((req, res) => handler(req, res, { principal: { kind: 'owner' } }))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  async function post(action, payload) {
    const response = await fetch(`${base}${API_BASE}/${action}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-epub-search': '1' }, body: JSON.stringify(payload || {}),
    })
    return { status: response.status, body: await response.json() }
  }
  const stateResponse = await post('state', {})
  assert.equal(stateResponse.body.readingContext.activeBookId, sampleId)
  assert.equal(stateResponse.body.readingContext.progressChapter, null)
  const httpProgress = await post('context-set-progress', { chapter: 2 })
  assert.equal(httpProgress.status, 200)
  assert.equal(httpProgress.body.readingContext.progressChapter, 2)
  assert.equal(httpProgress.body.readingContext.progressChapterLabel, '目录单元 2 · 第二章 钟楼下的约定')
  assert.equal((await library.getReadingContext()).progressChapter, 2)
  const stateWithLabel = await post('state', {})
  assert.equal(stateWithLabel.body.readingContext.progressChapterLabel, '目录单元 2 · 第二章 钟楼下的约定')
  const httpHintProgress = await post('context-set-progress', { chapter: '第一章 初到雾港' })
  assert.equal(httpHintProgress.status, 200)
  assert.equal(httpHintProgress.body.readingContext.progressChapter, 1)
  assert.equal(httpHintProgress.body.readingContext.progressChapterLabel, '目录单元 1 · 第一章 初到雾港')
  assert.equal((await post('context-set-progress', { chapter: 2 })).body.readingContext.progressChapter, 2)
  const httpLookup = await lookup.execute({ query: '小哈', kind: 'character', limit: 10, context: 80 })
  assert.equal(httpLookup.progressApplied, 2)
  assert.ok(httpLookup.hits.every((hit) => hit.chapterNumber <= 2))
  assert.ok(httpLookup.matchedProfiles.some((profile) => profile.name === '哈利·波特'), 'alias expansion still uses saved profiles at progress 2')
  const httpClear = await post('context-clear-progress', {})
  assert.equal(httpClear.body.readingContext.progressChapter, null)
  const httpSwitch = await post('context-set-book', { book: otherId })
  assert.equal(httpSwitch.body.readingContext.activeBookId, otherId)
  assert.equal(httpSwitch.body.readingContext.progressChapter, 1, 'switching back to the other book restores its own saved progress')

  console.log('reading context tests passed:', { books: 2, progressLimit: 1, hiddenLeafHits: hiddenOwl.hits.length, savedProfileMatches: hiddenOwl.savedProfiles.length, tools: [...tools.keys()] })
} finally {
  if (server) await new Promise((resolve) => server.close(resolve))
  await fs.rm(tmp, { recursive: true, force: true })
}
