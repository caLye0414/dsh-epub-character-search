// 世界之声 “查书原文”: session-pinned book, per-book progress, switch-controlled spoiler allowance.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLibrary } from '../lib/host/library.js'
import { registerAgentIntegration } from '../lib/host/agent.js'
import {
  CAPABILITIES_PLUGIN, CHARACTER_SEARCH_VERSION, defaultSessionBindingsFile, readSessionBinding,
} from '../lib/host/session-binding.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const sampleBytes = await fs.readFile(path.join(here, 'fixtures/sample.epub'))
const secondBytes = await fs.readFile(path.join(here, 'fixtures/second.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-session-binding-test-'))
const dataDir = path.join(tmp, 'data')
const bindingsFile = path.join(tmp, 'world', 'session-bindings.json')
const execFor = (id) => ({ agent: { session: { id } } })
try {
  const library = createLibrary({
    dataDir, sessionBindingsFile: bindingsFile, capabilitiesFile: path.join(dataDir, 'capabilities.json'),
    pluginVersion: CHARACTER_SEARCH_VERSION,
  })
  assert.equal(library.sessionBindingsFile, bindingsFile)
  assert.equal(defaultSessionBindingsFile(dataDir), path.join(path.dirname(dataDir), 'epub-world', 'session-bindings.json'))
  const plain = createLibrary({ dataDir })
  assert.equal(plain.sessionBindingsFile, path.join(path.dirname(dataDir), 'epub-world', 'session-bindings.json'))
  assert.equal(plain.capabilitiesFile, path.join(dataDir, 'capabilities.json'))
  assert.equal(await library.getSessionBinding('missing'), null)

  await library.setRoot(path.join(tmp, '书库'))
  const sample = (await library.importEpub(sampleBytes, 'sample.epub')).book
  const other = (await library.importEpub(secondBytes, 'second.epub')).book
  const sampleId = sample.id
  const otherId = other.id
  assert.ok(sampleId !== otherId)

  // Ordinary chat memory: first book read to chapter 1, then the active book is the second book.
  await library.setActiveBook(sampleId)
  await library.setReadingProgress(1)
  await library.setActiveBook(otherId)
  await library.setReadingProgress(1)
  const before = await library.getReadingContext()
  assert.equal(before.activeBookId, otherId)
  assert.equal(before.progressChapter, 1)
  const sampleMemory = before.books.find((book) => book.id === sampleId)
  assert.equal(sampleMemory.progressChapter, 1)
  assert.ok(sampleMemory.progressChapterLabel.includes('第一章 初到雾港'))

  // 世界之声 owns this file and writes it with atomic rename; only its documented shape is read here.
  const ownerFile = path.join(path.dirname(bindingsFile), 'owner.json')
  const writeOwner = async (overrides = {}) => {
    await fs.mkdir(path.dirname(ownerFile), { recursive: true })
    await fs.writeFile(ownerFile, JSON.stringify({
      schema: 1, plugin: 'dsh-epub-world', pid: process.pid, instanceId: 'binding-test-owner', ...overrides,
    }), 'utf8')
  }
  const writeBindings = async (sessions) => {
    await fs.mkdir(path.dirname(bindingsFile), { recursive: true })
    await fs.writeFile(bindingsFile, JSON.stringify({ schema: 1, sessions }), 'utf8')
    await writeOwner()
  }
  const sampleTitle = sample.title
  const rows = {
    'sess-story': { bookId: sampleId, allowAhead: false, worldId: 'world_a', updatedAt: '2026-12-31T00:00:00.000Z' },
    'sess-ahead': { bookId: sampleId, allowAhead: true, worldId: 'world_a', updatedAt: '2026-12-31T00:00:00.000Z' },
    'sess-other-book': { bookId: otherId, allowAhead: false, worldId: 'world_b', updatedAt: '2026-12-31T00:00:00.000Z' },
    'sess-missing': { bookId: '不存在的书-x', allowAhead: false, worldId: 'world_c', updatedAt: '2026-12-31T00:00:00.000Z' },
    'sess-bad-flags': { bookId: sampleId, worldId: 'world_a' },
    'sess-bad-book': { bookId: '../escape', allowAhead: false, worldId: 'world_a' },
  }
  await writeBindings(rows)
  assert.deepEqual(await readSessionBinding(bindingsFile, 'sess-story'), { bookId: sampleId, allowAhead: false, worldId: 'world_a' })
  assert.equal(await readSessionBinding(bindingsFile, 'sess-bad-flags'), null, 'entries without boolean allowAhead are ignored')
  assert.equal(await readSessionBinding(bindingsFile, 'sess-bad-book'), null, 'unsafe book ids are ignored')
  // Bindings only apply while 世界之声 is alive in this same host process.
  await writeOwner({ pid: process.pid + 1 })
  assert.equal(await readSessionBinding(bindingsFile, 'sess-story'), null, 'owner marker from another process is stale')
  await fs.rm(ownerFile)
  assert.equal(await readSessionBinding(bindingsFile, 'sess-story'), null, 'missing owner marker disables bindings')
  await writeOwner({ plugin: 'other-plugin' })
  assert.equal(await readSessionBinding(bindingsFile, 'sess-story'), null, 'foreign owner marker is ignored')
  await writeOwner({ instanceId: '' })
  assert.equal(await readSessionBinding(bindingsFile, 'sess-story'), null, 'owner marker without instance id is ignored')
  await writeOwner()

  const tools = new Map()
  let skill = null
  registerAgentIntegration({ tools: { register(tool) { tools.set(tool.name, tool) } }, skills: { register(value) { skill = value } } }, { library })
  const lookup = tools.get('epub_lookup')
  const readTool = tools.get('epub_read_context')
  const contextTool = tools.get('epub_reading_context')
  assert.ok(skill.content.includes('SESSION_BOOK_LOCKED'))
  assert.ok(skill.content.includes('SESSION_READING_LOCKED'))
  assert.ok(skill.content.includes('允许查看后文'))

  const readState = async () => JSON.parse(await fs.readFile(path.join(dataDir, 'reading-context.json'), 'utf8'))

  // 1. Bound session pins the shared book even though the ordinary active book is the second one.
  const w = execFor('sess-story')
  const bound = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, context: 120 }, w)
  assert.equal(bound.book.id, sampleId)
  assert.equal(bound.progressApplied, 1, 'uses the bound book’s own saved progress, not the active book’s')
  assert.equal(bound.progressStored, 1)
  assert.ok(bound.progressStoredLabel.includes('第一章 初到雾港'))
  assert.equal(bound.progressAheadAllowedBy, null)
  assert.deepEqual(bound.sessionBinding, { worldId: 'world_a', bookId: sampleId, allowAhead: false, bookTitle: sampleTitle })
  assert.equal(bound.readingContext.activeBookId, otherId, 'ordinary chat active book is not changed')
  assert.equal(bound.readingContext.explicitOtherBook, false)
  assert.equal(bound.hits.length, 0, 'chapter 2 stays hidden under the bound book’s progress')
  assert.equal(bound.savedProfiles.length >= 0, true)
  const boundText = lookup.output.render({}, bound)[0].text
  assert.ok(boundText.includes('本次使用本会话“查书原文”绑定的书'), 'render names the session-pinned book')
  assert.ok(boundText.includes('聊天当前书籍没有改变'))
  assert.ok(boundText.includes('阅读进度限制：当前只检索目录单元 1–1'))
  assert.ok(!boundText.includes('本次使用已保存的聊天当前书籍'))
  assert.equal(lookup.output.presentationMeta({}, bound).progressChapterLabel, bound.progressStoredLabel)

  // 2. In a bound session the tool-call allowAhead argument cannot widen what the switch allows.
  const tryAhead = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, allowAhead: true }, w)
  assert.equal(tryAhead.progressApplied, 1)
  assert.equal(tryAhead.progressBypassed, false)
  assert.equal(tryAhead.hits.length, 0)
  await assert.rejects(() => readTool.execute({ chapter: 2 }, w), (error) => error.code === 'PROGRESS_BLOCKED')
  const clippedRange = await readTool.execute({ chapterRange: { from: 1, to: 2 }, maxChars: 256, allowAhead: true }, w)
  assert.equal(clippedRange.progressApplied, 1, 'the tool-call allowAhead cannot open the bound book’s chapter 2')
  assert.equal(clippedRange.progressBypassed, false)
  assert.equal(clippedRange.clippedByProgress, true)
  assert.ok(clippedRange.chunks.every((chunk) => chunk.chapterNumber <= 1))
  const boundRead = await readTool.execute({ chapter: 1, maxChars: 256 }, w)
  assert.equal(boundRead.progressApplied, 1)
  assert.ok(readTool.output.render({}, boundRead)[0].text.includes('本次使用本会话“查书原文”绑定的书'))

  // 3. A different explicit book is refused (SESSION_BOOK_LOCKED); the bound book may still be named explicitly.
  await assert.rejects(
    () => lookup.execute({ query: '的', book: otherId }, w),
    (error) => error.code === 'SESSION_BOOK_LOCKED' && error.message.includes(sampleTitle),
  )
  await assert.rejects(() => readTool.execute({ chapter: 1, book: 'second' }, w), (error) => error.code === 'BOOK_NOT_FOUND')
  const sameBook = await lookup.execute({ query: '哈利', book: sampleId, limit: 2, context: 60 }, w)
  assert.equal(sameBook.book.id, sampleId)
  assert.equal(sameBook.sessionBinding.bookId, sampleId)

  // 4. reading_context: get explains the binding; set_book/set_progress/clear_progress are locked and change nothing.
  const got = await contextTool.execute({ action: 'get' }, w)
  assert.equal(got.sessionBinding.bookId, sampleId)
  assert.ok(got.readingContext.books.some((book) => book.id === sampleId && book.progressChapter === 1))
  assert.ok(contextTool.output.render({}, got)[0].text.includes('【本会话已绑定】'))
  for (const args of [
    { action: 'set_book', book: sampleId }, { action: 'set_progress', chapter: 2 }, { action: 'clear_progress' },
  ]) {
    await assert.rejects(() => contextTool.execute(args, w), (error) => error.code === 'SESSION_READING_LOCKED')
  }
  const untouched = await readState()
  assert.equal(untouched.activeBookId, otherId)
  assert.equal(untouched.progressByBook[otherId], 1)
  assert.equal(untouched.progressByBook[sampleId], 1)

  // 5. The world switch “允许查看后文” opens the spoiler range without requiring an allowAhead argument anywhere.
  const aheadExec = execFor('sess-ahead')
  const ahead = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, context: 100 }, aheadExec)
  assert.equal(ahead.book.id, sampleId)
  assert.equal(ahead.progressApplied, null)
  assert.equal(ahead.progressBypassed, true)
  assert.equal(ahead.progressAheadAllowedBy, 'session')
  assert.equal(ahead.progressStored, 1)
  assert.ok(ahead.hits.length >= 1 && ahead.hits[0].chapterNumber === 2)
  const aheadText = lookup.output.render({}, ahead)[0].text
  assert.ok(aheadText.includes('本会话已开启“允许查看后文（可能剧透）”'))
  assert.ok(aheadText.includes('原进度：' + ahead.progressStoredLabel))
  const aheadRange = await readTool.execute({ chapterRange: { from: 1, to: 2 }, maxChars: 256 }, aheadExec)
  assert.equal(aheadRange.progressBypassed, true)
  assert.equal(aheadRange.progressAheadAllowedBy, 'session')
  assert.ok(aheadRange.chunks.some((chunk) => chunk.chapterNumber === 2))
  assert.ok(aheadRange.nextCursor)
  const aheadResume = await readTool.execute({ cursor: aheadRange.nextCursor, maxChars: 256 }, aheadExec)
  assert.equal(aheadResume.continued, true, 'cursor resumes under the session-level permission without allowAhead')
  assert.equal(aheadResume.progressBypassed, true)
  assert.ok(readTool.output.render({}, aheadResume)[0].text.startsWith('【EPUB 原文'))

  // 6. An ordinary chat (or a session with malformed/absent binding) is unchanged; explicit other books now use their own saved progress.
  const ordinary = await lookup.execute({ query: '的', limit: 1, context: 40 })
  assert.equal(ordinary.book.id, otherId)
  assert.equal(ordinary.progressApplied, 1)
  assert.equal(ordinary.sessionBinding, null)
  assert.ok(lookup.output.render({}, ordinary)[0].text.includes('本次使用已保存的聊天当前书籍'))
  const ordinaryByExec = await lookup.execute({ query: '的', limit: 1, context: 40 }, execFor('sess-not-bound'))
  assert.equal(ordinaryByExec.book.id, otherId)
  const badFlags = await lookup.execute({ query: '的', limit: 1, context: 40 }, execFor('sess-bad-flags'))
  assert.equal(badFlags.sessionBinding, null)
  assert.equal(badFlags.book.id, otherId)
  const explicitSample = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, context: 80, book: sampleId })
  assert.equal(explicitSample.book.id, sampleId)
  assert.equal(explicitSample.progressApplied, 1, 'explicit other book uses its own progress')
  assert.ok(explicitSample.hits.every((hit) => hit.chapterNumber <= 1))
  assert.ok(lookup.output.render({}, explicitSample)[0].text.includes('本次显式指定了另一本书'))
  const explicitAhead = await lookup.execute({ query: '猫头鹰', kind: 'text', limit: 10, context: 80, book: sampleId, allowAhead: true })
  assert.equal(explicitAhead.progressApplied, null)
  assert.equal(explicitAhead.progressBypassed, true)
  assert.equal(explicitAhead.progressAheadAllowedBy, 'tool')
  assert.ok(explicitAhead.hits.some((hit) => hit.chapterNumber === 2))
  const ctxGet = await contextTool.execute({ action: 'get' }, execFor('sess-not-bound'))
  assert.equal('sessionBinding' in ctxGet, false)
  const ordinarySwitch = await contextTool.execute({ action: 'set_book', book: sampleId })
  assert.equal(ordinarySwitch.readingContext.activeBookId, sampleId)
  assert.equal(ordinarySwitch.readingContext.progressChapter, 1)
  await contextTool.execute({ action: 'set_book', book: otherId })

  // 7. Each binding is independent: a session pinned to the second book reflects the second book’s own progress.
  const otherBound = await lookup.execute({ query: '的', limit: 2 }, execFor('sess-other-book'))
  assert.equal(otherBound.book.id, otherId)
  assert.equal(otherBound.progressApplied, 1)
  assert.equal(otherBound.sessionBinding.allowAhead, false)

  // 8. A bound book that is no longer in the library fails loudly instead of falling back to the active book.
  await assert.rejects(
    () => lookup.execute({ query: '哈利' }, execFor('sess-missing')),
    (error) => error.code === 'SESSION_BOOK_MISSING' && error.status === 409,
  )
  await assert.rejects(() => readTool.execute({ chapter: 1 }, execFor('sess-missing')), (error) => error.code === 'SESSION_BOOK_MISSING')
  await assert.rejects(
    () => contextTool.execute({ action: 'set_progress', chapter: 1 }, execFor('sess-missing')),
    (error) => error.code === 'SESSION_READING_LOCKED',
  )

  // 9. Corrupt or foreign-shape binding files are ignored rather than breaking ordinary chats.
  await fs.writeFile(bindingsFile, '{not json', 'utf8')
  assert.equal(await library.getSessionBinding('sess-story'), null)
  const afterCorrupt = await lookup.execute({ query: '的', limit: 1, context: 40 }, w)
  assert.equal(afterCorrupt.sessionBinding, null)
  assert.equal(afterCorrupt.book.id, otherId)
  await fs.writeFile(bindingsFile, JSON.stringify({ schema: 2, sessions: { 'sess-story': rows['sess-story'] } }), 'utf8')
  assert.equal(await library.getSessionBinding('sess-story'), null)
  await fs.writeFile(bindingsFile, JSON.stringify({ schema: 1, sessions: [] }), 'utf8')
  assert.equal(await library.getSessionBinding('sess-story'), null)

  // 10. Capability handshake published by the character-search plugin.
  await library.publishCapabilities()
  const capabilities = JSON.parse(await fs.readFile(path.join(dataDir, 'capabilities.json'), 'utf8'))
  assert.equal(capabilities.schema, 1)
  assert.equal(capabilities.plugin, CAPABILITIES_PLUGIN)
  assert.equal(capabilities.plugin, 'dsh-epub-character-search')
  assert.equal(capabilities.version, '1.5.0-1')
  assert.equal(capabilities.version, CHARACTER_SEARCH_VERSION)
  const packageJson = JSON.parse(await fs.readFile(path.join(here, '..', 'package.json'), 'utf8'))
  assert.equal(packageJson.version, CHARACTER_SEARCH_VERSION, 'capability version mirrors package.json')
  assert.equal(capabilities.pid, process.pid)
  assert.equal(typeof capabilities.instanceId, 'string')
  assert.ok(capabilities.instanceId.length > 0)
  assert.equal(capabilities.sessionBindingsFile, bindingsFile)
  assert.deepEqual(capabilities.features, { sessionBookBinding: true, perBookProgress: true })
  assert.ok(!Number.isNaN(Date.parse(capabilities.updatedAt)))
  assert.equal(typeof capabilities.updatedAt, 'string')
  // Unloading withdraws our own marker; a marker from another process/version is left alone.
  await fs.writeFile(path.join(dataDir, 'capabilities.json'), JSON.stringify({ ...capabilities, pid: process.pid + 1 }), 'utf8')
  assert.equal(await library.unpublishCapabilities(), false)
  await library.publishCapabilities()
  await fs.writeFile(path.join(dataDir, 'capabilities.json'), JSON.stringify({ ...capabilities, version: '9.9.9' }), 'utf8')
  assert.equal(await library.unpublishCapabilities(), false)
  await library.publishCapabilities()
  assert.equal(await library.unpublishCapabilities(), true)
  await assert.rejects(() => fs.readFile(path.join(dataDir, 'capabilities.json'), 'utf8'), (error) => error.code === 'ENOENT')
  // A late/duplicate unload is a harmless no-op.
  assert.equal(await library.unpublishCapabilities(), false)

  // 同进程同版本重载：旧实例的清理不得删掉新实例发布的标记。
  await library.publishCapabilities()
  const successor = createLibrary({ dataDir, sessionBindingsFile: bindingsFile, pluginVersion: CHARACTER_SEARCH_VERSION })
  await successor.publishCapabilities()
  const reloaded = JSON.parse(await fs.readFile(path.join(dataDir, 'capabilities.json'), 'utf8'))
  assert.notEqual(reloaded.instanceId, capabilities.instanceId)
  assert.equal(await library.unpublishCapabilities(), false, 'old instance must not remove successor marker')
  assert.equal(JSON.parse(await fs.readFile(path.join(dataDir, 'capabilities.json'), 'utf8')).instanceId, reloaded.instanceId)
  assert.equal(await successor.unpublishCapabilities(), true)

  console.log('session binding tests passed:', {
    boundBook: sampleId, activeBook: otherId, boundProgress: bound.progressApplied,
    switchAhead: ahead.hits.length, capabilities: capabilities.version,
  })
} finally {
  await fs.rm(tmp, { recursive: true, force: true })
}
