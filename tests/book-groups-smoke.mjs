// Host-side regression for display-only book categories (v1.4.3).
// Categories live in the plugin data directory; no book folder, EPUB, chapter,
// index, profile, reading progress or settings file is rewritten by them.
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { API_BASE, createEpubSearchHandler } from '../index.js'
import {
  BOOK_GROUPS_LIMIT, BOOK_GROUP_NAME_LIMIT, createLibrary, normalizeBookGroups,
} from '../lib/host/library.js'
import { sha256 } from '../lib/host/util.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixtures = path.join(here, 'fixtures')
const sampleBytes = await fs.readFile(path.join(fixtures, 'sample.epub'))
const secondBytes = await fs.readFile(path.join(fixtures, 'second.epub'))
const ncxBytes = await fs.readFile(path.join(fixtures, 'ncx.epub'))

async function snapshotTree(dir) {
  const result = {}
  async function walk(current, relative) {
    const entries = await fs.readdir(current, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      const rel = relative ? `${relative}/${entry.name}` : entry.name
      const stat = await fs.stat(full)
      if (entry.isDirectory()) {
        result[`${rel}/`] = { mtimeMs: stat.mtimeMs }
        await walk(full, rel)
      } else {
        result[rel] = {
          size: stat.size,
          mtimeMs: stat.mtimeMs,
          sha256: sha256(await fs.readFile(full)),
        }
      }
    }
  }
  await walk(dir, '')
  return result
}

// ── Pure normalizer: tolerant reads never invent a second membership ────────
{
  const known = new Set(['book-a', 'book-b', 'book-c'])
  const normalized = normalizeBookGroups({
    viewMode: 'grid',
    groups: [
      { id: 'group-one', name: '  悬疑   推理  ', bookIds: ['book-a', 'book-a', 'ghost'] },
      { id: 'group-one', name: '重复标识', bookIds: ['book-b'] },
      { id: 'bad id!', name: '无效标识', bookIds: ['book-b'] },
      { id: 'group-two', name: '悬疑 推理', bookIds: ['book-c'] },
      { id: 'group-three', name: '文学', bookIds: ['book-a', 'book-b'] },
      { id: 'group-four', name: '   ', bookIds: ['book-c'] },
    ],
  }, known)
  assert.equal(normalized.schema, 1)
  assert.equal(normalized.viewMode, 'flat', 'an unknown stored view mode falls back to the original list')
  assert.deepEqual(normalized.groups, [
    { id: 'group-one', name: '悬疑 推理', bookIds: ['book-a'] },
    { id: 'group-three', name: '文学', bookIds: ['book-b'] },
  ], 'invalid/duplicate groups, unknown books and a second membership of the same book are ignored')
  assert.deepEqual(normalizeBookGroups(null), { schema: 1, groups: [], viewMode: 'flat' })
  assert.equal(normalizeBookGroups({ viewMode: 'grouped', groups: [] }).viewMode, 'grouped')
}

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'epubx-groups-test-'))
const dataDir = path.join(tmp, 'plugin-data')
const libraryRoot = path.join(tmp, 'DSH EPUB 书库')
const library = createLibrary({ dataDir })
let server

try {
  await library.setRoot(libraryRoot)
  const sample = await library.importEpub(sampleBytes, 'sample.epub')
  const second = await library.importEpub(secondBytes, 'second.epub')
  const ncx = await library.importEpub(ncxBytes, 'ncx.epub')
  const sampleId = sample.book.id
  const secondId = second.book.id
  const ncxId = ncx.book.id
  assert.ok(sampleId && secondId && ncxId)
  const initialState = await library.getState()
  assert.deepEqual(initialState.bookGroups, { schema: 1, groups: [], viewMode: 'flat' })
  assert.equal(initialState.books.length, 3)

  const rootBefore = await snapshotTree(libraryRoot)
  const dataBefore = await snapshotTree(dataDir)
  assert.equal(Object.keys(rootBefore).filter((key) => key.endsWith('/') && !key.slice(0, -1).includes('/')).length, 3,
    'the real book folders are still the only top-level folders in the library root')

  const handler = createEpubSearchHandler({
    library,
    getLlm: () => null,
    getDefaultModel: () => null,
    analysisJobs: { start: async () => { throw new Error('not used') }, list: () => [], dispose() {} },
  })
  server = http.createServer((req, res) => handler(req, res, { principal: { kind: 'owner' } }))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = async (action, payload = {}) => {
    const response = await fetch(`${base}${API_BASE}/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-dsh-epub-search': '1' },
      body: JSON.stringify(payload),
    })
    return { status: response.status, body: await response.json() }
  }

  const groupA = 'group-mystery'
  const groupB = 'group-classics'
  let saved = await post('book-groups-save', {
    groups: [
      { id: groupA, name: '  悬疑   推理  ', bookIds: [sampleId, 'book-removed-earlier'] },
      { id: groupB, name: '经典文学', bookIds: [secondId] },
    ],
    viewMode: 'grouped',
  })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.deepEqual(saved.body.bookGroups, {
    schema: 1,
    groups: [
      { id: groupA, name: '悬疑 推理', bookIds: [sampleId] },
      { id: groupB, name: '经典文学', bookIds: [secondId] },
    ],
    viewMode: 'grouped',
  })
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore,
    'saving categories does not change a single entry, byte or mtime under the library root')
  const dataAfter = await snapshotTree(dataDir)
  assert.deepEqual(Object.keys(dataAfter), [...Object.keys(dataBefore), 'book-groups.json'].sort((a, b) => a.localeCompare(b)),
    'the only new plugin-data file is book-groups.json')
  for (const [key, value] of Object.entries(dataBefore)) assert.deepEqual(dataAfter[key], value, `existing plugin data unchanged: ${key}`)
  const onDisk = JSON.parse(await fs.readFile(path.join(dataDir, 'book-groups.json'), 'utf8'))
  assert.equal(onDisk.schema, 2)
  assert.equal(onDisk.libraries.length, 1)
  const storedA = onDisk.libraries[0]
  assert.equal(storedA.root, path.resolve(libraryRoot))
  assert.equal(storedA.viewMode, 'grouped')
  assert.equal(typeof storedA.updatedAt, 'string')
  assert.deepEqual(storedA.groups.map((group) => group.bookIds), [[sampleId], [secondId]])
  assert.ok(!JSON.stringify(onDisk).includes('book-removed-earlier'), 'unknown/stale book ids are not persisted')

  let state = await post('state')
  assert.equal(state.status, 200)
  assert.equal(state.body.books.length, 3, 'categorizing never imports or removes books')
  assert.deepEqual(state.body.bookGroups, saved.body.bookGroups)
  assert.deepEqual((await createLibrary({ dataDir }).getState()).bookGroups, saved.body.bookGroups,
    'a fresh library instance reads the same categories from disk')

  // Moving a book is one membership change; its other memberships are cleared.
  saved = await post('book-groups-save', {
    groups: [
      { id: groupA, name: '悬疑 推理', bookIds: [] },
      { id: groupB, name: '经典文学', bookIds: [secondId, sampleId] },
    ],
    viewMode: 'grouped',
  })
  assert.equal(saved.status, 200)
  assert.deepEqual(saved.body.bookGroups.groups.map((group) => group.bookIds), [[], [secondId, sampleId]])
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore, 'moving between categories leaves bookstore folders alone')

  // View mode is a persisted preference, not a category mutation.
  saved = await post('book-groups-save', {
    groups: saved.body.bookGroups.groups,
    viewMode: 'flat',
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.bookGroups.viewMode, 'flat')
  assert.deepEqual(saved.body.bookGroups.groups, (await post('state')).body.bookGroups.groups,
    'switching to the flat list keeps every category and membership')
  const afterFlat = await snapshotTree(libraryRoot)
  assert.deepEqual(afterFlat, rootBefore)

  // Rename, then delete a category. Books stay in the library.
  const renamed = await post('book-groups-save', {
    groups: [
      { id: groupA, name: '推理小说', bookIds: [] },
      { id: groupB, name: '经典文学', bookIds: [secondId, sampleId] },
    ],
    viewMode: 'grouped',
  })
  assert.equal(renamed.status, 200)
  assert.equal(renamed.body.bookGroups.groups[0].name, '推理小说')
  const deleted = await post('book-groups-save', {
    groups: [renamed.body.bookGroups.groups[0]],
    viewMode: 'grouped',
  })
  assert.equal(deleted.status, 200)
  assert.deepEqual(deleted.body.bookGroups.groups, [{ id: groupA, name: '推理小说', bookIds: [] }])
  state = await post('state')
  assert.equal(state.body.books.length, 3, 'deleting a category deletes no book folder')
  assert.deepEqual(state.body.books.map((book) => book.id).sort(), [sampleId, secondId, ncxId].sort())
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore, 'rename/delete category leaves books, indexes, profiles and progress intact')

  // ── Categories belong to one library root, not to the plugin globally ──────
  const rootedA = await post('book-groups-save', {
    groups: [{ id: 'group-a-root', name: 'A 的分类', bookIds: [sampleId] }],
    viewMode: 'grouped',
  })
  assert.equal(rootedA.status, 200)
  const otherRoot = path.join(tmp, '另一个书库')
  let switched = await library.setRoot(otherRoot)
  assert.equal(switched.libraryRoot, otherRoot)
  assert.deepEqual(switched.books, [])
  assert.deepEqual(switched.bookGroups, { schema: 1, groups: [], viewMode: 'flat' },
    'a different library root starts with its own empty categories and the original flat view')
  const importInB = await library.importEpub(sampleBytes, 'sample.epub')
  assert.equal(importInB.book.id, sampleId, 'the same content can have the same book id under two roots')
  state = await library.getState()
  assert.deepEqual(state.bookGroups, { schema: 1, groups: [], viewMode: 'flat' },
    'the same book id in root B does not inherit root A categories')
  const rootBBefore = await snapshotTree(otherRoot)
  const rootedB = await post('book-groups-save', {
    groups: [{ id: 'group-b-root', name: 'B 的分类', bookIds: [sampleId] }],
    viewMode: 'grouped',
  })
  assert.equal(rootedB.status, 200)
  assert.deepEqual(rootedB.body.bookGroups.groups.map((group) => group.name), ['B 的分类'])
  assert.deepEqual(await snapshotTree(otherRoot), rootBBefore, 'saving root B categories does not touch its book folder')
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore, 'saving root B categories does not touch root A folders')
  const storeAfterB = JSON.parse(await fs.readFile(path.join(dataDir, 'book-groups.json'), 'utf8'))
  assert.equal(storeAfterB.schema, 2)
  assert.equal(storeAfterB.libraries.length, 2)
  assert.deepEqual(storeAfterB.libraries.map((entry) => entry.root).sort(),
    [libraryRoot, otherRoot].map((root) => path.resolve(root)).sort(), 'both roots keep their own category store entry')
  switched = await library.setRoot(libraryRoot)
  assert.equal(switched.libraryRoot, libraryRoot)
  assert.equal(switched.books.length, 3)
  assert.deepEqual(switched.bookGroups, rootedA.body.bookGroups,
    'switching back to root A restores its categories and memberships, not root B’s')
  assert.ok(!JSON.stringify(switched.bookGroups).includes('B 的分类'))
  state = await post('state')
  assert.deepEqual(state.body.bookGroups, rootedA.body.bookGroups)
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore, 'switching back leaves root A folders untouched')

  // Validation is strict and failures never replace the last good file.
  const good = (await post('state')).body.bookGroups
  const groupFileBefore = await fs.readFile(path.join(dataDir, 'book-groups.json'), 'utf8')
  const invalidCases = [
    { label: 'empty name', payload: { groups: [{ id: 'group-x', name: '   ', bookIds: [] }], viewMode: 'grouped' }, code: 'GROUP_NAME_REQUIRED' },
    { label: 'too long name', payload: { groups: [{ id: 'group-x', name: '书'.repeat(BOOK_GROUP_NAME_LIMIT + 1), bookIds: [] }], viewMode: 'grouped' }, code: 'GROUP_NAME_TOO_LONG' },
    { label: 'duplicate name', payload: { groups: [{ id: 'group-x', name: '同名', bookIds: [] }, { id: 'group-y', name: ' 同名 ', bookIds: [] }], viewMode: 'grouped' }, code: 'GROUP_NAME_DUPLICATE' },
    { label: 'duplicate membership across groups', payload: { groups: [{ id: 'group-x', name: '甲', bookIds: [sampleId] }, { id: 'group-y', name: '乙', bookIds: [sampleId] }], viewMode: 'grouped' }, code: 'GROUP_BOOK_DUPLICATE' },
    { label: 'duplicate membership inside a group', payload: { groups: [{ id: 'group-x', name: '甲', bookIds: [sampleId, sampleId] }], viewMode: 'grouped' }, code: 'GROUP_BOOK_DUPLICATE' },
    { label: 'bad group id', payload: { groups: [{ id: 'bad id!', name: '甲', bookIds: [] }], viewMode: 'grouped' }, code: 'GROUP_ID_INVALID' },
    { label: 'bad view', payload: { groups: [], viewMode: 'grid' }, code: 'GROUP_VIEW_INVALID' },
    { label: 'bad shape', payload: { groups: 'not-an-array', viewMode: 'grouped' }, code: 'BOOK_GROUPS_INVALID' },
    { label: 'control characters', payload: { groups: [{ id: 'group-x', name: '甲\n乙', bookIds: [] }], viewMode: 'grouped' }, code: 'GROUP_NAME_INVALID' },
    { label: 'too many groups', payload: { groups: Array.from({ length: BOOK_GROUPS_LIMIT + 1 }, (_, i) => ({ id: `group-${i}`, name: `分类 ${i}`, bookIds: [] })), viewMode: 'grouped' }, code: 'BOOK_GROUPS_LIMIT' },
  ]
  for (const testCase of invalidCases) {
    const response = await post('book-groups-save', testCase.payload)
    assert.equal(response.status, 400, `${testCase.label}: status`)
    assert.equal(response.body.ok, false, `${testCase.label}: not ok`)
    assert.equal(response.body.error.code, testCase.code, `${testCase.label}: error code`)
    assert.deepEqual((await post('state')).body.bookGroups, good, `${testCase.label}: previous grouping is retained`)
    assert.equal(await fs.readFile(path.join(dataDir, 'book-groups.json'), 'utf8'), groupFileBefore,
      `${testCase.label}: persisted file was not replaced`)
  }
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore, 'failed saves never touch the library root')

  // A damaged presentation file does not make books unreadable; it behaves as
  // "no categories yet" and is only overwritten by a later explicit save.
  await fs.writeFile(path.join(dataDir, 'book-groups.json'), '{not json')
  const fallback = await createLibrary({ dataDir }).getState()
  assert.deepEqual(fallback.bookGroups, { schema: 1, groups: [], viewMode: 'flat' })
  assert.equal(fallback.books.length, 3)
  assert.deepEqual(await snapshotTree(libraryRoot), rootBefore)

  // A schema-1 file from the first run of this version belongs to the root
  // configured at that time; migrating it must not show it for the next root.
  const legacyDataDir = path.join(tmp, 'legacy-data')
  const legacyRootA = path.join(tmp, '旧书库 A')
  const legacyRootB = path.join(tmp, '新书库 B')
  const legacy = createLibrary({ dataDir: legacyDataDir })
  await legacy.setRoot(legacyRootA)
  const legacyImport = await legacy.importEpub(secondBytes, 'second.epub')
  const legacyBookId = legacyImport.book.id
  await fs.writeFile(path.join(legacyDataDir, 'book-groups.json'), JSON.stringify({
    schema: 1,
    groups: [{ id: 'group-legacy', name: '旧分类', bookIds: [legacyBookId] }],
    viewMode: 'grouped',
    updatedAt: '2026-12-26T11:00:00.000Z',
  }))
  const expectedLegacyView = {
    schema: 1, groups: [{ id: 'group-legacy', name: '旧分类', bookIds: [legacyBookId] }], viewMode: 'grouped',
  }
  assert.deepEqual((await legacy.getState()).bookGroups, expectedLegacyView)
  await legacy.setRoot(legacyRootB)
  const migrated = JSON.parse(await fs.readFile(path.join(legacyDataDir, 'book-groups.json'), 'utf8'))
  assert.equal(migrated.schema, 2)
  assert.equal(migrated.libraries.length, 1)
  assert.equal(migrated.libraries[0].root, path.resolve(legacyRootA))
  assert.equal(migrated.libraries[0].groups[0].name, '旧分类')
  assert.deepEqual((await legacy.getState()).bookGroups, { schema: 1, groups: [], viewMode: 'flat' },
    'the new root does not inherit legacy groups that belonged to the previous root')
  await legacy.setRoot(legacyRootA)
  assert.deepEqual((await legacy.getState()).bookGroups, expectedLegacyView,
    'migration pins the old schema-1 grouping to the root that owned it')

  console.log('book groups host tests passed:', {
    books: 3,
    validationCases: invalidCases.length,
    rootFilesChecked: Object.keys(rootBefore).length,
    libraryRootsKeptSeparate: 2,
  })
} finally {
  if (server) await new Promise((resolve) => server.close(resolve))
  await fs.rm(tmp, { recursive: true, force: true })
}
