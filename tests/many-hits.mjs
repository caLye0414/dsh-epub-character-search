import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createLibrary } from '../lib/host/library.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const bytes = await fs.readFile(path.join(here, 'fixtures/many.epub'))
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-many-test-'))
try {
  const library = createLibrary({ dataDir: path.join(tmp, 'data') })
  await library.setRoot(path.join(tmp, 'library'))
  const imported = await library.importEpub(bytes, 'many.epub')
  const bookId = imported.book.id
  assert.equal(imported.book.chapterCount, 2)
  const result = await library.search(bookId, '林舟')
  assert.equal(result.total, 16)
  assert.equal(result.hits.length, 10)
  assert.equal(result.truncated, true)
  assert.equal(result.limit, 10)
  assert.equal(result.hits[0].first, true)
  assert.equal(result.hits[0].order, 1)
  assert.equal(result.hits[0].chapterNumber, 1)
  assert.equal(result.hits[9].order, 10)
  assert.equal(result.hits[9].chapterNumber, 1)
  for (let i = 1; i < result.hits.length; i += 1) {
    const previous = result.hits[i - 1]
    const current = result.hits[i]
    assert.ok(previous.chapterIndex < current.chapterIndex || (previous.chapterIndex === current.chapterIndex && previous.start < current.start))
    assert.equal(current.order, i + 1)
    assert.equal(current.first, false)
  }
  for (const hit of result.hits) {
    assert.ok(hit.preview.match === '林舟')
    assert.ok(hit.preview.before.length <= 50 && hit.preview.after.length <= 50)
    assert.equal(hit.chapterChar, hit.start + 1)
  }
  assert.ok(result.hits[0].preview.beforeTruncated === false)
  const alias = await library.search(bookId, '小林')
  assert.equal(alias.total, 4)
  assert.equal(alias.hits[0].chapterNumber, 2)
  assert.ok(alias.hits[0].globalChar > alias.hits[0].chapterChar, 'global position includes the previous chapter')
  assert.equal(alias.truncated, false)
  console.log('many-hits test passed:', { total: result.total, shown: result.hits.length, aliasTotal: alias.total })
} finally {
  await fs.rm(tmp, { recursive: true, force: true })
}
