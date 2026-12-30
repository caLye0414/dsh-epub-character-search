/**
 * Per-book on-disk library. Every book is one self-contained folder under the
 * configured library root:
 *
 *   <book>/
 *     original.epub              unchanged uploaded EPUB
 *     book.json                  bibliography + import/index facts
 *     chapters.json              reading-order chapter manifest
 *     chapters/0001.txt …        extracted plain chapter text
 *     index/search-index.json    rebuildable local search index
 *     characters/<id>.json       that book's saved character profiles
 *
 * No state inside a book folder is absolute, so a whole folder can be moved or
 * backed up and discovered again under the same or another library root.
 */
import { constants as fsConstants } from 'node:fs'
import { promises as fs } from 'node:fs'
import { randomUUID } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { parseEpub } from './epub.js'
import {
  HIT_LIMIT, INDEX_FORMAT, PREVIEW_RADIUS, assertIndexShape, buildIndex, buildPreview,
  chapterStartOffsets, findApproximatePassages, findOccurrences,
} from './search-index.js'
import { buildChapterOutline, resolveChapterHint } from './chapter-map.js'
import { findKeywordCandidates } from './keyword-search.js'
import {
  defaultSessionBindingsFile, readSessionBinding, removePluginCapabilities, writePluginCapabilities,
} from './session-binding.js'
import {
  AppError, atomicWriteFile, atomicWriteJson, bookFolderName, clamp, cleanString, expandHome, isSafeBookId,
  isSafeProfileId, normalizeText, randomToken, readJsonFile, safeDisplayName, sha256,
} from './util.js'

const BOOK_SCHEMA = 1
const CHAPTERS_SCHEMA = 1
const SETTINGS_SCHEMA = 1
const BOOK_GROUPS_SCHEMA = 1
const BOOK_GROUPS_STORE_SCHEMA = 2
export const BOOK_GROUP_NAME_LIMIT = 40
export const BOOK_GROUPS_LIMIT = 100
const BOOK_GROUP_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/
const BOOK_GROUPS_VIEW_MODES = new Set(['flat', 'grouped'])

/**
 * Display-only book categories. This metadata is never stored under the
 * library root: moving a book between categories must not move, rename or
 * rewrite any book folder, chapter, index or profile.
 */
function tidyGroupName(value) {
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Tolerant reader for on-disk metadata (also used for state snapshots). Bad
 * entries are ignored without making the whole library unreadable. When
 * knownBookIds is passed, memberships of books not in the current library are
 * hidden from the returned view.
 */
export function normalizeBookGroups(raw, knownBookIds = null) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const groups = []
  const seenIds = new Set()
  const seenNames = new Set()
  const assigned = new Set()
  for (const item of Array.isArray(source.groups) ? source.groups : []) {
    if (groups.length >= BOOK_GROUPS_LIMIT) break
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    if (typeof item.id !== 'string' || !BOOK_GROUP_ID_PATTERN.test(item.id) || seenIds.has(item.id)) continue
    if (typeof item.name !== 'string') continue
    const name = Array.from(tidyGroupName(item.name.replace(/[\u0000-\u001f\u007f]/g, ' ')))
      .slice(0, BOOK_GROUP_NAME_LIMIT).join('')
    const nameKey = name.toLocaleLowerCase()
    if (!name || seenNames.has(nameKey)) continue
    const bookIds = []
    for (const bookId of Array.isArray(item.bookIds) ? item.bookIds : []) {
      if (!isSafeBookId(bookId) || assigned.has(bookId)) continue
      if (knownBookIds !== null && !knownBookIds.has(bookId)) continue
      assigned.add(bookId)
      bookIds.push(bookId)
    }
    seenIds.add(item.id)
    seenNames.add(nameKey)
    groups.push({ id: item.id, name, bookIds })
  }
  return {
    schema: BOOK_GROUPS_SCHEMA,
    groups,
    viewMode: BOOK_GROUPS_VIEW_MODES.has(source.viewMode) ? source.viewMode : 'flat',
  }
}

/** Strict validator for a whole write: no silent truncation or reordering. */
function validateBookGroupsInput(input, knownBookIds) {
  const invalid = () => new AppError('BOOK_GROUPS_INVALID', '分类数据格式无效，请重试。', 400)
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid()
  if (!Array.isArray(input.groups)) throw invalid()
  if (input.groups.length > BOOK_GROUPS_LIMIT) {
    throw new AppError('BOOK_GROUPS_LIMIT', `最多可以创建 ${BOOK_GROUPS_LIMIT} 个分类。`, 400)
  }
  const viewMode = input.viewMode === undefined ? 'flat' : input.viewMode
  if (!BOOK_GROUPS_VIEW_MODES.has(viewMode)) {
    throw new AppError('GROUP_VIEW_INVALID', '书籍视图设置无效。', 400)
  }
  const groups = []
  const seenIds = new Set()
  const seenNames = new Set()
  const assigned = new Set()
  for (const raw of input.groups) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid()
    if (typeof raw.id !== 'string' || !BOOK_GROUP_ID_PATTERN.test(raw.id) || seenIds.has(raw.id)) {
      throw new AppError('GROUP_ID_INVALID', '分类标识无效或重复，请刷新页面后重试。', 400)
    }
    if (typeof raw.name !== 'string') throw invalid()
    if (/[\u0000-\u001f\u007f]/.test(raw.name)) {
      throw new AppError('GROUP_NAME_INVALID', '分类名称不能包含控制字符。', 400)
    }
    const name = tidyGroupName(raw.name)
    if (!name) throw new AppError('GROUP_NAME_REQUIRED', '请输入分类名称。', 400)
    if (Array.from(name).length > BOOK_GROUP_NAME_LIMIT) {
      throw new AppError('GROUP_NAME_TOO_LONG', `分类名称不能超过 ${BOOK_GROUP_NAME_LIMIT} 个字符。`, 400)
    }
    const nameKey = name.toLocaleLowerCase()
    if (seenNames.has(nameKey)) {
      throw new AppError('GROUP_NAME_DUPLICATE', `已经有名为“${name}”的分类，请换一个名称。`, 400)
    }
    if (!Array.isArray(raw.bookIds)) throw invalid()
    const bookIds = []
    for (const bookId of raw.bookIds) {
      if (!isSafeBookId(bookId)) throw invalid()
      if (assigned.has(bookId)) {
        throw new AppError('GROUP_BOOK_DUPLICATE', '同一本书只能放在一个分类里。', 400)
      }
      assigned.add(bookId)
      // A book removed since the page loaded simply drops out; it must not
      // make saving unrelated category edits fail.
      if (knownBookIds.has(bookId)) bookIds.push(bookId)
    }
    seenIds.add(raw.id)
    seenNames.add(nameKey)
    groups.push({ id: raw.id, name, bookIds })
  }
  return { schema: BOOK_GROUPS_SCHEMA, groups, viewMode }
}

/**
 * On-disk book-groups.json (schema 2) holds one display grouping per library
 * root. Switching libraries therefore neither shows another library's
 * categories nor drops the previous library's memberships. Older schema-1
 * files belong to the root that was configured when they were written.
 */
function normalizeBookGroupsStore(raw, legacyRoot = null) {
  if (raw && typeof raw === 'object' && raw.schema === BOOK_GROUPS_STORE_SCHEMA && Array.isArray(raw.libraries)) {
    const libraries = []
    const seenRoots = new Set()
    for (const item of raw.libraries) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.root !== 'string' || !path.isAbsolute(item.root)) continue
      const root = path.resolve(item.root)
      if (seenRoots.has(root)) continue
      seenRoots.add(root)
      const view = normalizeBookGroups(item)
      libraries.push({
        root,
        groups: view.groups,
        viewMode: view.viewMode,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : null,
      })
    }
    return { schema: BOOK_GROUPS_STORE_SCHEMA, libraries }
  }
  if (raw && typeof raw === 'object' && raw.schema === BOOK_GROUPS_SCHEMA
    && typeof legacyRoot === 'string' && legacyRoot) {
    const view = normalizeBookGroups(raw)
    return {
      schema: BOOK_GROUPS_STORE_SCHEMA,
      libraries: [{
        root: path.resolve(legacyRoot),
        groups: view.groups,
        viewMode: view.viewMode,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
      }],
    }
  }
  return { schema: BOOK_GROUPS_STORE_SCHEMA, libraries: [] }
}

/** Default per-user plugin data directory. */
export function resolveDshHome(env = process.env) {
  return env.DSH_HOME ? path.resolve(env.DSH_HOME) : path.join(os.homedir(), '.dsh')
}

/** Every name/alias a saved profile can be found by. */
export function profileSearchKeys(profile) {
  const keys = [profile?.name, ...(Array.isArray(profile?.aliases) ? profile.aliases : [])]
  if (Array.isArray(profile?.analyzedFrom)) keys.push(...profile.analyzedFrom)
  else if (typeof profile?.analyzedFrom === 'string') keys.push(profile.analyzedFrom)
  return keys.filter((value) => typeof value === 'string' && value.trim().length > 0)
}

/** Whether a normalized query names this profile. */
export function profileMatchesQuery(profile, normalizedQuery) {
  return profileSearchKeys(profile).some((key) => normalizeText(key) === normalizedQuery)
}

/** All text stored in one saved profile, including aliases and source evidence. */
function savedProfileSearchTexts(profile) {
  const texts = [...profileSearchKeys(profile)]
  for (const fieldName of ['identity', 'appearance', 'clothing', 'personality']) {
    const field = profile?.[fieldName]
    if (!field || typeof field !== 'object') continue
    if (typeof field.summary === 'string') texts.push(field.summary)
    if (Array.isArray(field.evidence)) for (const quote of field.evidence) if (typeof quote === 'string') texts.push(quote)
  }
  if (Array.isArray(profile?.relationships)) {
    for (const relationship of profile.relationships) {
      if (!relationship || typeof relationship !== 'object') continue
      if (typeof relationship.target === 'string') texts.push(relationship.target)
      if (typeof relationship.relation === 'string') texts.push(relationship.relation)
      if (Array.isArray(relationship.evidence)) for (const quote of relationship.evidence) if (typeof quote === 'string') texts.push(quote)
    }
  }
  return texts.filter((text) => typeof text === 'string' && text.trim())
}

/** Compact, bounded profile view returned to chat tools (never gated by progress). */
function compactSavedProfile(profile) {
  const summary = (key) => {
    const value = profile?.[key]
    return value && typeof value === 'object' && typeof value.summary === 'string' ? cleanString(value.summary, 1200) : ''
  }
  const relationships = Array.isArray(profile?.relationships)
    ? profile.relationships.slice(0, 30).map((item) => ({
      target: cleanString(typeof item?.target === 'string' ? item.target : '', 200),
      relation: cleanString(typeof item?.relation === 'string' ? item.relation : '', 400),
    })).filter((item) => item.target || item.relation)
    : []
  return {
    id: profile.id,
    name: profile.name,
    aliases: Array.isArray(profile.aliases) ? profile.aliases.filter((alias) => typeof alias === 'string').slice(0, 30) : [],
    identity: summary('identity'),
    appearance: summary('appearance'),
    clothing: summary('clothing'),
    personality: summary('personality'),
    relationships,
  }
}

function numeric(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

class Library {
  constructor(dataDir, { sessionBindingsFile, capabilitiesFile, pluginVersion = '' } = {}) {
    this.dataDir = dataDir
    this.settingsFile = path.join(dataDir, 'settings.json')
    this.readingContextFile = path.join(dataDir, 'reading-context.json')
    this.bookGroupsFile = path.join(dataDir, 'book-groups.json')
    this.sessionBindingsFile = typeof sessionBindingsFile === 'string' && sessionBindingsFile.trim()
      ? path.resolve(sessionBindingsFile)
      : defaultSessionBindingsFile(dataDir)
    this.capabilitiesFile = typeof capabilitiesFile === 'string' && capabilitiesFile.trim()
      ? path.resolve(capabilitiesFile)
      : path.join(dataDir, 'capabilities.json')
    this.pluginVersion = typeof pluginVersion === 'string' ? pluginVersion : ''
    this.capabilityInstanceId = randomUUID()
    this._queue = Promise.resolve()
  }

  _withLock(operation) {
    const run = this._queue.then(operation, operation)
    this._queue = run.then(() => undefined, () => undefined)
    return run
  }

  suggestedRoot() {
    return path.join(os.homedir(), 'Documents', 'DSH EPUB 书库')
  }

  async _readSettings() {
    try {
      const parsed = await readJsonFile(this.settingsFile)
      if (parsed && typeof parsed === 'object' && typeof parsed.libraryRoot === 'string' && parsed.libraryRoot.trim()) {
        return { schema: SETTINGS_SCHEMA, libraryRoot: parsed.libraryRoot }
      }
    } catch {
      // A damaged settings file behaves like an unconfigured library; it is
      // replaced on the next explicit save rather than guessed at.
    }
    return { schema: SETTINGS_SCHEMA, libraryRoot: null }
  }

  /** Chat reading memory: one active book and per-book chapter progress. */
  async _readReadingContextFile() {
    try {
      const parsed = await readJsonFile(this.readingContextFile)
      if (parsed && typeof parsed === 'object' && parsed.schema === 1) {
        const progressByBook = {}
        if (parsed.progressByBook && typeof parsed.progressByBook === 'object' && !Array.isArray(parsed.progressByBook)) {
          for (const [bookId, value] of Object.entries(parsed.progressByBook)) {
            if (isSafeBookId(bookId) && Number.isInteger(value) && value >= 1) progressByBook[bookId] = value
          }
        }
        return {
          schema: 1,
          activeBookId: typeof parsed.activeBookId === 'string' && isSafeBookId(parsed.activeBookId) ? parsed.activeBookId : null,
          progressByBook,
        }
      }
    } catch {
      // Missing or damaged memory behaves like an unset context; keep the
      // library usable and replace it on the next explicit setting.
    }
    return { schema: 1, activeBookId: null, progressByBook: {} }
  }

  _contextForState(books, raw) {
    const explicit = raw.activeBookId ? (books.find((book) => book.id === raw.activeBookId) || null) : null
    const activeBook = explicit || (!raw.activeBookId && books.length === 1 ? books[0] : null)
    const summarize = (book) => ({
      id: book.id,
      title: book.title,
      authors: Array.isArray(book.authors) ? book.authors : [],
      chapterCount: book.chapterCount,
    })
    const progressFor = (book) => {
      const value = raw.progressByBook ? raw.progressByBook[book.id] : null
      return Number.isInteger(value) && value >= 1 && value <= book.chapterCount ? value : null
    }
    return {
      activeBookId: activeBook ? activeBook.id : null,
      activeBook: activeBook ? summarize(activeBook) : null,
      explicit: Boolean(explicit),
      progressChapter: activeBook ? progressFor(activeBook) : null,
      books: books.map((book) => ({
        ...summarize(book),
        progressChapter: progressFor(book),
        active: Boolean(activeBook && activeBook.id === book.id),
      })),
    }
  }

  /**
   * Attach human-readable labels to saved progress values. Progress itself is
   * stored as a directory-unit ceiling for backwards compatibility; the label
   * comes from the book's chapter manifest and is display-only.
   */
  async _attachProgressLabels(root, context) {
    if (!context) return context
    for (const book of context.books) {
      if (!Number.isInteger(book.progressChapter) || book.progressChapter < 1) continue
      try {
        const chapters = await this._readChaptersManifest(path.join(root, book.id))
        const outline = buildChapterOutline(chapters)
        const info = outline.chapters[book.progressChapter - 1]
        if (info) book.progressChapterLabel = info.chapterLabel
      } catch {
        // Labels are a display enhancement; keep the stored numeric progress usable.
      }
    }
    if (context.activeBook && Number.isInteger(context.progressChapter)) {
      const active = context.books.find((book) => book.id === context.activeBook.id)
      if (active && active.progressChapterLabel) {
        context.progressChapterLabel = active.progressChapterLabel
        context.activeBook.progressChapterLabel = active.progressChapterLabel
      }
    }
    return context
  }

  /** Read the configured library root; throws a user-facing error when absent. */
  async _requireRoot() {
    const settings = await this._readSettings()
    if (!settings.libraryRoot) {
      throw new AppError('ROOT_NOT_CONFIGURED', '尚未配置书库根目录，请先设置书库。', 409)
    }
    const root = settings.libraryRoot
    let stat
    try {
      stat = await fs.stat(root)
    } catch {
      throw new AppError('ROOT_MISSING', '书库根目录不存在，请重新选择或保存书库设置。', 409)
    }
    if (!stat.isDirectory()) throw new AppError('ROOT_NOT_DIRECTORY', '书库根目录不是文件夹，请重新设置。', 409)
    return root
  }

  async _readBookMeta(dir) {
    const meta = await readJsonFile(path.join(dir, 'book.json'))
    if (!meta || typeof meta !== 'object' || meta.schema !== BOOK_SCHEMA
      || typeof meta.title !== 'string' || !Array.isArray(meta.authors)) {
      throw new Error('book.json is not a recognized book record')
    }
    return meta
  }

  async _readChaptersManifest(dir) {
    let manifest
    try {
      manifest = await readJsonFile(path.join(dir, 'chapters.json'))
    } catch {
      throw new AppError('BOOK_CORRUPT', '章节清单缺失或损坏，无法打开这本书。', 500)
    }
    if (!manifest || manifest.schema !== CHAPTERS_SCHEMA || !Array.isArray(manifest.chapters)) {
      throw new AppError('BOOK_CORRUPT', '章节清单格式无法识别，无法打开这本书。', 500)
    }
    return manifest.chapters
  }

  chapterPath(dir, file) {
    if (typeof file !== 'string' || !file) throw new AppError('BOOK_CORRUPT', '章节文件记录无效。', 500)
    const resolved = path.resolve(dir, file)
    const root = path.resolve(dir)
    if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
      throw new AppError('BOOK_CORRUPT', '章节文件路径越出了书库文件夹。', 500)
    }
    return resolved
  }

  async _loadBook(bookId) {
    const root = await this._requireRoot()
    if (!isSafeBookId(bookId)) throw new AppError('BOOK_ID_INVALID', '书籍标识无效。', 400)
    const dir = path.join(root, bookId)
    let meta
    try {
      meta = await this._readBookMeta(dir)
    } catch (error) {
      if (error && error.code === 'ENOENT') throw new AppError('BOOK_NOT_FOUND', '未找到这本书，可能已从书库移走。', 404)
      throw new AppError('BOOK_CORRUPT', '这本书的 book.json 缺失或损坏，无法打开。', 500)
    }
    const chapters = await this._readChaptersManifest(dir)
    return { root, dir, meta, chapters }
  }

  async _indexPresent(dir) {
    try {
      const stat = await fs.stat(path.join(dir, 'index', 'search-index.json'))
      return stat.isFile() && stat.size > 0
    } catch {
      return false
    }
  }

  async _profileCount(dir) {
    try {
      const entries = await fs.readdir(path.join(dir, 'characters'), { withFileTypes: true })
      return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('.')).length
    } catch {
      return 0
    }
  }

  async _summary(meta, id, dir) {
    const indexReady = await this._indexPresent(dir)
    return {
      id,
      title: cleanString(meta.title, 240),
      authors: Array.isArray(meta.authors) ? meta.authors.filter((name) => typeof name === 'string').slice(0, 20) : [],
      language: typeof meta.language === 'string' ? meta.language : '',
      publisher: typeof meta.publisher === 'string' ? meta.publisher : '',
      date: typeof meta.date === 'string' ? meta.date : '',
      chapterCount: numeric(meta.chapterCount),
      charCount: numeric(meta.charCount),
      addedAt: typeof meta.addedAt === 'string' ? meta.addedAt : null,
      updatedAt: typeof meta.updatedAt === 'string' ? meta.updatedAt : null,
      indexStatus: indexReady ? 'ready' : 'missing',
      indexBuiltAt: typeof meta.index?.builtAt === 'string' ? meta.index.builtAt : null,
      epubHash: typeof meta.epubHash === 'string' ? meta.epubHash : '',
      sourceFilename: typeof meta.sourceFilename === 'string' ? meta.sourceFilename : `${id}.epub`,
      profileCount: await this._profileCount(dir),
    }
  }

  async _scanFolders(root) {
    let entries
    try {
      entries = await fs.readdir(root, { withFileTypes: true })
    } catch {
      throw new AppError('ROOT_UNREADABLE', '无法读取书库根目录，请检查访问权限。', 409)
    }
    return entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))
  }

  /** State shown on the page: root facts plus one summary row per valid book. */
  async getState() {
    const settings = await this._readSettings()
    const suggestedRoot = this.suggestedRoot()
    if (!settings.libraryRoot) {
      return {
        configured: false, libraryRoot: null, suggestedRoot,
        rootExists: false, rootWritable: false, books: [], warnings: [],
        readingContext: this._contextForState([], {}),
        bookGroups: normalizeBookGroups(null),
      }
    }
    const root = settings.libraryRoot
    let stat
    try {
      stat = await fs.stat(root)
    } catch {
      return {
        configured: true, libraryRoot: root, suggestedRoot,
        rootExists: false, rootWritable: false, books: [], warnings: [],
        readingContext: this._contextForState([], {}),
        bookGroups: normalizeBookGroups(null),
      }
    }
    if (!stat.isDirectory()) {
      return {
        configured: true, libraryRoot: root, suggestedRoot,
        rootExists: false, rootWritable: false, books: [], warnings: [],
        readingContext: this._contextForState([], {}),
        bookGroups: normalizeBookGroups(null),
      }
    }
    let rootWritable = true
    try {
      await fs.access(root, fsConstants.W_OK)
    } catch {
      rootWritable = false
    }
    const books = []
    const warnings = []
    for (const folder of await this._scanFolders(root)) {
      const dir = path.join(root, folder)
      let meta
      try {
        meta = await this._readBookMeta(dir)
      } catch {
        warnings.push({ folder, message: '该文件夹缺少有效的 book.json，未作为书籍载入。' })
        continue
      }
      books.push(await this._summary(meta, folder, dir))
    }
    books.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN') || a.id.localeCompare(b.id))
    const rawContext = await this._readReadingContextFile()
    const readingContext = await this._attachProgressLabels(root, this._contextForState(books, rawContext))
    const bookGroups = await this._readBookGroups(root, new Set(books.map((book) => book.id)))
    return {
      configured: true, libraryRoot: root, suggestedRoot, rootExists: true, rootWritable, books, warnings,
      readingContext, bookGroups,
    }
  }

  /** Save and prepare a library root directory. */
  async setRoot(input) {
    return this._withLock(async () => {
      const raw = cleanString(typeof input === 'string' ? input : '', 2000)
      if (!raw) throw new AppError('ROOT_REQUIRED', '请输入书库根目录路径。', 400)
      const expanded = expandHome(raw)
      if (!path.isAbsolute(expanded)) {
        throw new AppError('ROOT_NOT_ABSOLUTE', '请输入绝对路径（可以使用 ~ 表示主目录）。', 400)
      }
      const root = path.resolve(expanded)
      if (path.dirname(root) === root) {
        throw new AppError('ROOT_TOO_BROAD', '不能把整个磁盘根目录作为书库，请选择或新建一个专用文件夹。', 400)
      }
      try {
        const stat = await fs.stat(root).catch(() => null)
        if (stat && !stat.isDirectory()) throw new AppError('ROOT_NOT_DIRECTORY', '该路径不是文件夹，请重新选择。', 400)
        if (!stat) await fs.mkdir(root, { recursive: true })
        await fs.access(root, fsConstants.R_OK | fsConstants.W_OK)
      } catch (error) {
        if (error instanceof AppError) throw error
        throw new AppError('ROOT_NOT_WRITABLE', '无法创建或写入这个书库目录，请检查路径和访问权限。', 400)
      }
      const previous = await this._readSettings()
      if (previous.libraryRoot && previous.libraryRoot !== root) {
        // Before settings point somewhere else, pin an older schema-1 file to
        // the library it was created for. This happens inside the write lock.
        await this._migrateLegacyBookGroups(previous.libraryRoot)
      }
      await atomicWriteJson(this.settingsFile, { schema: SETTINGS_SCHEMA, libraryRoot: root })
      return this.getState()
    })
  }

  /**
   * Display-only categories stored beside settings.json in the plugin data
   * directory, isolated per library root. The current library's book ids are
   * the only memberships shown.
   */
  async _readBookGroupsFile() {
    try {
      return await readJsonFile(this.bookGroupsFile)
    } catch {
      // A missing or damaged presentation file means no categories yet. It is
      // replaced only by an explicit save and never touches the library root.
      return null
    }
  }

  async _readBookGroups(root, knownBookIds) {
    const store = normalizeBookGroupsStore(await this._readBookGroupsFile(), root)
    const entry = store.libraries.find((item) => item.root === path.resolve(root))
    return normalizeBookGroups(entry || null, knownBookIds)
  }

  /** One-time schema-1 -> schema-2 conversion before the root changes. */
  async _migrateLegacyBookGroups(legacyRoot) {
    const raw = await this._readBookGroupsFile()
    if (!raw || typeof raw !== 'object' || raw.schema !== BOOK_GROUPS_SCHEMA) return
    const store = normalizeBookGroupsStore(raw, legacyRoot)
    await atomicWriteJson(this.bookGroupsFile, store)
  }

  /** Replace this library's display categories and book-picker view. */
  async saveBookGroups(input) {
    return this._withLock(async () => {
      const root = await this._requireRoot()
      const knownBookIds = new Set()
      for (const folder of await this._scanFolders(root)) {
        try {
          await this._readBookMeta(path.join(root, folder))
          knownBookIds.add(folder)
        } catch {
          // Folders without a valid book record are not membership targets.
        }
      }
      const next = validateBookGroupsInput(input, knownBookIds)
      const store = normalizeBookGroupsStore(await this._readBookGroupsFile(), root)
      const entry = {
        root,
        groups: next.groups,
        viewMode: next.viewMode,
        updatedAt: new Date().toISOString(),
      }
      const index = store.libraries.findIndex((item) => item.root === root)
      if (index >= 0) store.libraries[index] = entry
      else store.libraries.push(entry)
      await atomicWriteJson(this.bookGroupsFile, store)
      return normalizeBookGroups(entry, knownBookIds)
    })
  }

  /** Persistent chat reading memory (active book + chapter progress per book). */
  async getReadingContext() {
    return (await this.getState()).readingContext
  }

  /**
   * Read-only view of the optional per-session binding written by 世界之声.
   * It never changes the global active book or its saved progress.
   */
  async getSessionBinding(sessionId) {
    return readSessionBinding(this.sessionBindingsFile, sessionId)
  }

  /** Publish additive capability flags for the independent 世界之声 plugin. */
  async publishCapabilities() {
    await writePluginCapabilities(this.capabilitiesFile, {
      version: this.pluginVersion,
      instanceId: this.capabilityInstanceId,
      sessionBindingsFile: this.sessionBindingsFile,
    })
  }

  /** Withdraw this instance's capability marker when the plugin unloads. */
  async unpublishCapabilities() {
    return removePluginCapabilities(this.capabilitiesFile, {
      version: this.pluginVersion,
      instanceId: this.capabilityInstanceId,
    })
  }

  /** Persistently choose the book chat lookups use until changed again. */
  async setActiveBook(reference) {
    return this._withLock(async () => {
      const book = await this.resolveBookReference(reference)
      const raw = await this._readReadingContextFile()
      raw.activeBookId = book.id
      await atomicWriteJson(this.readingContextFile, {
        schema: 1, activeBookId: raw.activeBookId, progressByBook: raw.progressByBook, updatedAt: new Date().toISOString(),
      })
      return (await this.getState()).readingContext
    })
  }

  /** Set "read up to chapter N" for the active chat book (inclusive). */
  async setReadingProgress(input) {
    const isHint = typeof input === 'string'
    const hint = isHint ? input.trim() : ''
    if (isHint ? !hint : (!Number.isInteger(input) || input < 1)) {
      throw new AppError('CHAPTER_INVALID', '阅读进度需要是目录单元号（从 1 开始的整数）或章节提示（如“第一部 第3章”）。', 400)
    }
    return this._withLock(async () => {
      const state = await this.getState()
      if (!state.configured || !state.rootExists) {
        throw new AppError('ROOT_MISSING', '书库根目录尚未配置或不存在，请先在 EPUB 人物检索页面设置书库。', 409)
      }
      if (state.books.length === 0) throw new AppError('NO_BOOKS', '本地书库中还没有导入 EPUB。', 404)
      const active = state.readingContext.activeBook
      if (!active) {
        const options = state.books.map((book) => `《${book.title}》 [${book.id}]`).join('；')
        throw new AppError('NO_ACTIVE_BOOK', `尚未设置聊天当前书籍，请先设置一本书：${options}`, 409)
      }
      let chapter
      if (isHint) {
        const chapters = await this._readChaptersManifest(path.join(state.libraryRoot, active.id))
        const resolution = resolveChapterHint(buildChapterOutline(chapters), hint)
        if (resolution.status === 'none') {
          throw new AppError('CHAPTER_NOT_FOUND', `没有在当前书籍的目录中找到章节提示“${hint}”。请换一个章节标题、印刷章节号或目录单元号。`, 400)
        }
        if (resolution.status === 'ambiguous') {
          const labels = resolution.candidates.map((item) => item.chapterLabel).join('；')
          throw new AppError('CHAPTER_AMBIGUOUS', `章节提示“${hint}”匹配多个位置：${labels}。请改用候选标题中的独特字词，或直接使用候选的目录单元整数（见上）；部/卷限定在当前目录中没有归属映射，不能消除歧义。`, 400)
        }
        chapter = resolution.candidates[0].chapterNumber
      } else {
        chapter = input
      }
      if (chapter > active.chapterCount) {
        throw new AppError('CHAPTER_OUT_OF_RANGE', `《${active.title}》共 ${active.chapterCount} 个目录单元，阅读进度不能超过这个数。`, 400)
      }
      const raw = await this._readReadingContextFile()
      raw.activeBookId = active.id
      raw.progressByBook[active.id] = chapter
      await atomicWriteJson(this.readingContextFile, {
        schema: 1, activeBookId: raw.activeBookId, progressByBook: raw.progressByBook, updatedAt: new Date().toISOString(),
      })
      return (await this.getState()).readingContext
    })
  }

  /** Remove the chapter limit for the active book; other books' progress is kept. */
  async clearReadingProgress() {
    return this._withLock(async () => {
      const state = await this.getState()
      const active = state.readingContext.activeBook
      if (!active) return state.readingContext
      const raw = await this._readReadingContextFile()
      if (Object.prototype.hasOwnProperty.call(raw.progressByBook, active.id)) {
        delete raw.progressByBook[active.id]
        await atomicWriteJson(this.readingContextFile, {
          schema: 1, activeBookId: raw.activeBookId, progressByBook: raw.progressByBook, updatedAt: new Date().toISOString(),
        })
      }
      return (await this.getState()).readingContext
    })
  }

  /**
   * Search saved character profiles only. Independent of reading progress:
   * archives remain available even when later book chapters are hidden.
   */
  async searchProfiles(bookId, rawQuery, options = {}) {
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : ''
    const limit = clamp(Number.isFinite(options.limit) ? Math.trunc(options.limit) : 3, 1, 10)
    const { profiles, warnings } = await this.listProfiles(bookId)
    const normalized = normalizeText(query)
    const matched = normalized
      ? profiles.filter((profile) => savedProfileSearchTexts(profile).some((text) => normalizeText(text).includes(normalized)))
      : profiles
    return {
      query,
      total: matched.length,
      limit,
      truncated: matched.length > limit,
      profiles: matched.slice(0, limit).map(compactSavedProfile),
      warnings: warnings.slice(0, 5),
    }
  }

  async _chooseFolder(root, base) {
    let candidate = base
    for (let attempt = 2; attempt < 100; attempt += 1) {
      try {
        await fs.access(path.join(root, candidate))
        candidate = `${base}-${attempt}`
      } catch {
        return candidate
      }
    }
    return `${base}-${randomToken(3)}`
  }

  /**
   * Import one EPUB as a whole new book folder, deduplicated by content hash.
   * @param {Buffer|Uint8Array} bytes
   * @param {string} filename original upload name, stored as bibliography only
   */
  async importEpub(bytes, filename) {
    const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
    if (buffer.length === 0) throw new AppError('IMPORT_EMPTY', '上传的文件为空。', 400)
    return this._withLock(async () => {
      const root = await this._requireRoot()
      const hash = sha256(buffer)
      for (const folder of await this._scanFolders(root)) {
        const dir = path.join(root, folder)
        try {
          const existing = await this._readBookMeta(dir)
          if (existing.epubHash === hash) {
            return { duplicate: true, book: await this._summary(existing, folder, dir), warnings: [] }
          }
        } catch {
          // Broken folder: not a duplicate, leave it untouched.
        }
      }

      const displayName = safeDisplayName(filename)
      const parsed = parseEpub(buffer, { fallbackTitle: displayName })
      const now = new Date().toISOString()
      const chapterRecords = parsed.chapters.map((chapter, index) => ({
        index,
        title: chapter.title,
        file: `chapters/${String(index + 1).padStart(4, '0')}.txt`,
        charCount: chapter.text.length,
        sourceHref: chapter.href,
      }))
      const index = buildIndex(parsed.chapters.map((chapter, i) => ({
        file: chapterRecords[i].file,
        title: chapter.title,
        text: chapter.text,
      })))
      const base = bookFolderName(parsed.metadata.title, hash)
      const folderName = await this._chooseFolder(root, base)
      const meta = {
        schema: BOOK_SCHEMA,
        id: folderName,
        ...parsed.metadata,
        sourceFilename: displayName,
        epubHash: hash,
        epubSize: buffer.length,
        addedAt: now,
        updatedAt: now,
        chapterCount: parsed.chapters.length,
        charCount: parsed.chapters.reduce((total, chapter) => total + chapter.text.length, 0),
        index: { format: INDEX_FORMAT, builtAt: index.builtAt, stats: index.stats },
      }
      const staging = path.join(root, `.import-${process.pid}-${randomToken(8)}`)
      const finalDir = path.join(root, folderName)
      try {
        await fs.mkdir(path.join(staging, 'chapters'), { recursive: true })
        await fs.mkdir(path.join(staging, 'index'), { recursive: true })
        await fs.mkdir(path.join(staging, 'characters'), { recursive: true })
        await fs.writeFile(path.join(staging, 'original.epub'), buffer)
        for (let i = 0; i < parsed.chapters.length; i += 1) {
          await fs.writeFile(path.join(staging, 'chapters', `${String(i + 1).padStart(4, '0')}.txt`), parsed.chapters[i].text)
        }
        await atomicWriteJson(path.join(staging, 'chapters.json'), { schema: CHAPTERS_SCHEMA, chapters: chapterRecords })
        await atomicWriteJson(path.join(staging, 'index', 'search-index.json'), index)
        await atomicWriteJson(path.join(staging, 'book.json'), meta)
        await fs.rename(staging, finalDir)
      } catch (error) {
        await fs.rm(staging, { recursive: true, force: true }).catch(() => {})
        if (error instanceof AppError) throw error
        throw new AppError('IMPORT_FAILED', `写入书库失败：${error?.message ?? error}`, 500)
      }
      return {
        duplicate: false,
        book: await this._summary(meta, folderName, finalDir),
        warnings: parsed.warnings.slice(0, 20),
      }
    })
  }

  /** Book detail with chapter manifest (no chapter text) and index status. */
  async getBook(bookId) {
    const { dir, meta, chapters } = await this._loadBook(bookId)
    const summary = await this._summary(meta, bookId, dir)
    const outline = buildChapterOutline(chapters)
    const manifest = outline.chapters.map((chapter) => {
      const row = {
        index: chapter.index,
        number: chapter.chapterNumber,
        title: chapter.title || null,
        charCount: chapter.charCount,
        globalStart: chapter.globalStart,
        printedNumber: chapter.printedNumber,
        printedLabel: chapter.printedLabel,
        chapterLabel: chapter.chapterLabel,
      }
      return row
    })
    const indexReady = summary.indexStatus === 'ready'
    return {
      book: summary,
      chapters: manifest,
      index: {
        status: summary.indexStatus,
        builtAt: summary.indexBuiltAt,
        stats: indexReady && meta.index?.stats && typeof meta.index.stats === 'object' ? meta.index.stats : null,
      },
    }
  }

  /** One chapter's text for the in-page reader. */
  async getChapter(bookId, chapterIndex) {
    const { dir, chapters } = await this._loadBook(bookId)
    const index = Number(chapterIndex)
    if (!Number.isInteger(index) || index < 0 || index >= chapters.length) {
      throw new AppError('CHAPTER_NOT_FOUND', '没有这一章。', 404)
    }
    const chapter = chapters[index]
    const info = buildChapterOutline(chapters).chapters[index]
    const file = this.chapterPath(dir, chapter.file)
    let text
    try {
      text = await fs.readFile(file, 'utf8')
    } catch {
      throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法显示第 ${index + 1} 章。`, 500)
    }
    return {
      index,
      number: index + 1,
      title: typeof chapter.title === 'string' && chapter.title ? chapter.title : null,
      chapterLabel: info.chapterLabel,
      printedNumber: info.printedNumber,
      printedLabel: info.printedLabel,
      text,
      charCount: text.length,
      prev: index > 0,
      next: index < chapters.length - 1,
      chapterCount: chapters.length,
    }
  }

  /**
   * Read a contiguous global character range (chapters text concatenated)
   * without changing it. Used by chat context reading; callers apply budgets
   * and offsets returned by the local lookup tool.
   */
  async readBookRange(bookId, startAbs, endAbs) {
    if (!Number.isInteger(startAbs) || !Number.isInteger(endAbs) || startAbs < 0 || endAbs < startAbs) {
      throw new AppError('CONTEXT_RANGE_INVALID', '读取范围无效：需要非负且结束不小于开始的整数字符位置。', 400)
    }
    const { dir, meta, chapters } = await this._loadBook(bookId)
    const outline = buildChapterOutline(chapters)
    if (endAbs > outline.totalChars) {
      throw new AppError('CONTEXT_RANGE_INVALID', `读取范围超出全书长度（共 ${outline.totalChars} 字）。`, 400)
    }
    const chunks = []
    for (const info of outline.chapters) {
      const chapterAbsStart = info.globalStart
      const chapterAbsEnd = chapterAbsStart + info.charCount
      if (chapterAbsEnd <= startAbs) continue
      if (chapterAbsStart >= endAbs) break
      if (info.charCount <= 0) continue
      const rawChapter = chapters[info.index]
      const file = this.chapterPath(dir, rawChapter.file)
      let text
      try {
        text = await fs.readFile(file, 'utf8')
      } catch {
        throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法读取目录单元 ${info.chapterNumber}。`, 500)
      }
      if (text.length !== info.charCount) {
        throw new AppError('CHAPTER_LENGTH_MISMATCH', `目录单元 ${info.chapterNumber} 的文本长度与章节清单不一致，请先在插件页面重建索引后再读取。`, 409)
      }
      const from = Math.max(startAbs, chapterAbsStart) - chapterAbsStart
      const to = Math.min(endAbs, chapterAbsEnd) - chapterAbsStart
      if (to <= from) continue
      chunks.push({
        chapterIndex: info.index,
        chapterNumber: info.chapterNumber,
        chapterTitle: info.title || null,
        chapterLabel: info.chapterLabel,
        from,
        to,
        text: text.slice(from, to),
      })
    }
    return {
      book: {
        id: bookId,
        title: meta.title,
        authors: Array.isArray(meta.authors) ? meta.authors : [],
        chapterCount: outline.totalChapters,
        totalChars: outline.totalChars,
      },
      chunks,
    }
  }

  async _readChapterTexts(dir, chapters) {
    const texts = []
    for (let i = 0; i < chapters.length; i += 1) {
      const chapter = chapters[i]
      const file = this.chapterPath(dir, chapter.file)
      let text
      try {
        text = await fs.readFile(file, 'utf8')
      } catch {
        throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法读取第 ${i + 1} 章。`, 500)
      }
      texts.push({
        index: i, number: i + 1, file: chapter.file, title: chapter.title ?? null, text,
      })
    }
    return texts
  }

  /** Load chapter text for explicit AI analysis (never called by search). */
  async readAllChapterTexts(bookId) {
    const { dir, meta, chapters } = await this._loadBook(bookId)
    const texts = await this._readChapterTexts(dir, chapters)
    return {
      book: { id: bookId, title: meta.title, authors: meta.authors ?? [] },
      chapters: texts,
    }
  }

  /** Rebuild index/search-index.json from the chapter text only. */
  async rebuildIndex(bookId) {
    return this._withLock(async () => {
      const { dir, meta, chapters } = await this._loadBook(bookId)
      const texts = await this._readChapterTexts(dir, chapters)
      const index = buildIndex(texts)
      await atomicWriteJson(path.join(dir, 'index', 'search-index.json'), index)
      const updatedChapters = chapters.map((chapter, i) => ({
        ...chapter,
        charCount: texts[i].text.length,
      }))
      await atomicWriteJson(path.join(dir, 'chapters.json'), { schema: CHAPTERS_SCHEMA, chapters: updatedChapters })
      const updatedMeta = {
        ...meta,
        chapterCount: updatedChapters.length,
        charCount: texts.reduce((total, chapter) => total + chapter.text.length, 0),
        index: { format: INDEX_FORMAT, builtAt: index.builtAt, stats: index.stats },
        updatedAt: new Date().toISOString(),
      }
      await atomicWriteJson(path.join(dir, 'book.json'), updatedMeta)
      return this.getBook(bookId)
    })
  }

  async _readIndex(dir) {
    let raw
    try {
      raw = await fs.readFile(path.join(dir, 'index', 'search-index.json'), 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        throw new AppError('INDEX_MISSING', '本地索引缺失，请点击“重建索引”。', 409)
      }
      throw new AppError('INDEX_UNREADABLE', '无法读取本地索引，请点击“重建索引”。', 409)
    }
    let index
    try {
      index = JSON.parse(raw)
    } catch {
      throw new AppError('INDEX_CORRUPT', '本地索引文件损坏，请点击“重建索引”。', 409)
    }
    assertIndexShape(index)
    return index
  }

  /**
   * Search only the book's local index. Saved profile names/aliases may widen
   * the terms, still entirely through the local index; no model is touched.
   */
  async search(bookId, rawQuery) {
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : ''
    if (!query) throw new AppError('QUERY_REQUIRED', '请输入人名、简称或别名。', 400)
    if (query.length > 200) throw new AppError('QUERY_TOO_LONG', '检索词过长，请控制在 200 个字符以内。', 400)
    const qNorm = normalizeText(query)
    if (!qNorm) throw new AppError('QUERY_EMPTY', '检索词需要包含文字或数字。', 400)

    const { dir, chapters } = await this._loadBook(bookId)
    const outline = buildChapterOutline(chapters)
    const index = await this._readIndex(dir)
    const { profiles } = await this.listProfiles(bookId)
    const matchedProfiles = profiles.filter((profile) => profileMatchesQuery(profile, qNorm))

    const rawTerms = [query]
    for (const profile of matchedProfiles) rawTerms.push(...profileSearchKeys(profile))
    const terms = []
    const seenTerms = new Set()
    const displayByNormalized = new Map()
    for (const term of rawTerms) {
      const normalized = normalizeText(term)
      if (normalized && !seenTerms.has(normalized)) {
        seenTerms.add(normalized)
        terms.push(normalized)
        displayByNormalized.set(normalized, String(term).trim())
      }
    }
    const occurrences = findOccurrences(index, terms)
    const globalStarts = chapterStartOffsets(index)
    const texts = new Map()
    const readChapter = async (chapterIndex) => {
      if (texts.has(chapterIndex)) return texts.get(chapterIndex)
      const chapter = index.chapters[chapterIndex]
      if (!chapter) throw new AppError('INDEX_CORRUPT', '本地索引引用了不存在的章节，请点击“重建索引”。', 409)
      const file = this.chapterPath(dir, chapter.file)
      let text
      try {
        text = await fs.readFile(file, 'utf8')
      } catch {
        throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法生成第 ${chapterIndex + 1} 章的预览。`, 500)
      }
      texts.set(chapterIndex, text)
      return text
    }

    const hits = []
    for (let i = 0; i < occurrences.length && i < HIT_LIMIT; i += 1) {
      const occurrence = occurrences[i]
      const text = await readChapter(occurrence.chapterIndex)
      if (occurrence.start < 0 || occurrence.end > text.length || occurrence.start >= occurrence.end) {
        throw new AppError('INDEX_STALE', '索引位置与章节文本不一致，请点击“重建索引”。', 409)
      }
      const chapter = index.chapters[occurrence.chapterIndex]
      const chapterInfo = outline.chapters[occurrence.chapterIndex]
      hits.push({
        id: `hit-${occurrence.chapterIndex}-${occurrence.start}-${occurrence.end}`,
        order: i + 1,
        first: i === 0,
        term: displayByNormalized.get(occurrence.term) || occurrence.term,
        chapterIndex: occurrence.chapterIndex,
        chapterNumber: occurrence.chapterIndex + 1,
        chapterTitle: chapter.title ?? null,
        chapterLabel: chapterInfo ? chapterInfo.chapterLabel : `目录单元 ${occurrence.chapterIndex + 1}`,
        start: occurrence.start,
        end: occurrence.end,
        chapterChar: occurrence.start + 1,
        chapterLength: text.length,
        globalChar: (globalStarts[occurrence.chapterIndex] ?? 0) + occurrence.start + 1,
        preview: buildPreview(text, occurrence.start, occurrence.end, PREVIEW_RADIUS),
        previewRadius: PREVIEW_RADIUS,
      })
    }

    return {
      query,
      normalizedQuery: qNorm,
      terms: [...new Set(rawTerms.map((term) => term.trim()).filter(Boolean))],
      matchedProfiles: matchedProfiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        aliases: Array.isArray(profile.aliases) ? profile.aliases : [],
      })),
      total: occurrences.length,
      limit: HIT_LIMIT,
      truncated: occurrences.length > HIT_LIMIT,
      hits,
    }
  }

  /**
   * Resolve a book for the chat tool. A single-book library needs no book
   * parameter; a multi-book library asks for one of the listed ids instead of
   * silently searching the wrong title.
   * @param {string|undefined} reference title fragment, author or book id
   */
  async resolveBookReference(reference) {
    const state = await this.getState()
    if (!state.configured || !state.rootExists) {
      throw new AppError('ROOT_MISSING', '书库根目录尚未配置或不存在，请先在 EPUB 人物检索页面设置书库。', 409)
    }
    if (state.books.length === 0) throw new AppError('NO_BOOKS', '本地书库中还没有导入 EPUB。', 404)
    const describe = (books) => books.map((book) => `《${book.title}》 [${book.id}]`).join('；')
    const raw = cleanString(typeof reference === 'string' ? reference : '', 240).trim()
    if (!raw) {
      if (state.books.length === 1) return state.books[0]
      throw new AppError('BOOK_REQUIRED', `书库中有多本书，请用 book 指定其中一本：${describe(state.books)}`, 400)
    }
    const norm = normalizeText(raw)
    const lower = raw.toLowerCase()
    let matches = state.books.filter((book) => book.id === raw)
    if (matches.length === 0) {
      const exactTitle = norm ? state.books.filter((book) => normalizeText(book.title) === norm) : []
      if (exactTitle.length > 0) {
        matches = exactTitle
      } else {
        const byHash = lower.length >= 4 ? state.books.filter((book) => typeof book.epubHash === 'string' && book.epubHash.toLowerCase().startsWith(lower)) : []
        matches = byHash.length > 0 ? byHash : state.books.filter((book) => norm && (
          normalizeText(book.title).includes(norm)
          || normalizeText(book.id).includes(norm)
          || (book.authors || []).some((author) => normalizeText(author).includes(norm))
        ))
      }
    }
    if (matches.length === 1) return matches[0]
    if (matches.length > 1) {
      throw new AppError('BOOK_AMBIGUOUS', `有多本书匹配“${raw}”：${describe(matches)}。请提供更完整的书名或书库 ID。`, 400)
    }
    throw new AppError('BOOK_NOT_FOUND', `没有找到匹配“${raw}”的书。书库里有：${describe(state.books)}`, 404)
  }

  /**
   * Local-only literal lookup used by the 原文定位 module and the chat tool.
   * Short queries are keyword search; long quotations are located exactly and,
   * when that finds nothing, by aligned sentence anchors. Never calls a model.
   * @param {string} bookId
   * @param {string} rawQuery a name, keyword or pasted book passage
   * @param {{limit?:number,radius?:number,expandAliases?:boolean,maxChapter?:number,allowedChapters?:Set<number>|number[]}} options
   *   maxChapter is an inclusive 1-based chapter ceiling used by chat lookups;
   *   allowedChapters restricts hits to a set of zero-based directory units.
   *   The page and AI analysis do not pass either and keep full-book access.
   */
  async locate(bookId, rawQuery, options = {}) {
    const query = typeof rawQuery === 'string' ? rawQuery.trim() : ''
    if (!query) throw new AppError('QUERY_REQUIRED', '请输入原文、关键词或人名。', 400)
    if (query.length > 12000) throw new AppError('QUERY_TOO_LONG', '原文片段过长，请控制在 12000 个字符以内。', 400)
    const qNorm = normalizeText(query)
    if (!qNorm) throw new AppError('QUERY_EMPTY', '检索内容需要包含文字或数字。', 400)
    const limit = clamp(Number.isFinite(options.limit) ? Math.trunc(options.limit) : 10, 1, 20)
    const radius = clamp(Number.isFinite(options.radius) ? Math.trunc(options.radius) : PREVIEW_RADIUS, 0, 600)
    const maxChapter = Number.isInteger(options.maxChapter) && options.maxChapter > 0 ? options.maxChapter : null
    const allowedChapters = options.allowedChapters instanceof Set
      ? options.allowedChapters
      : (Array.isArray(options.allowedChapters) ? new Set(options.allowedChapters) : null)
    const { dir, chapters } = await this._loadBook(bookId)
    const outline = buildChapterOutline(chapters)
    const index = await this._readIndex(dir)

    let matchedProfiles = []
    const rawTerms = [query]
    if (options.expandAliases) {
      const { profiles } = await this.listProfiles(bookId)
      matchedProfiles = profiles.filter((profile) => profileMatchesQuery(profile, qNorm))
      for (const profile of matchedProfiles) rawTerms.push(...profileSearchKeys(profile))
    }
    const terms = []
    const seenTerms = new Set()
    const displayByNormalized = new Map()
    for (const term of rawTerms) {
      const normalized = normalizeText(term)
      if (normalized && !seenTerms.has(normalized)) {
        seenTerms.add(normalized)
        terms.push(normalized)
        displayByNormalized.set(normalized, String(term).trim())
      }
    }

    const isPassage = qNorm.length >= 16 && (/[。！？!?；;…\n\r]/.test(query) || query.length > 60)
    let occurrences = findOccurrences(index, terms, allowedChapters)
    if (maxChapter !== null || allowedChapters !== null) {
      occurrences = occurrences.filter((occurrence) => (maxChapter === null || occurrence.chapterIndex < maxChapter)
        && (allowedChapters === null || allowedChapters.has(occurrence.chapterIndex)))
    }
    let approximate = false
    let total = occurrences.length
    if (occurrences.length === 0 && isPassage) {
      const found = findApproximatePassages(index, query, qNorm, maxChapter === null ? Infinity : maxChapter, allowedChapters)
      if (found.length > 0) {
        occurrences = found
        approximate = true
        total = found.length
      }
    }

    const globalStarts = chapterStartOffsets(index)
    const texts = new Map()
    const readChapter = async (chapterIndex) => {
      if (texts.has(chapterIndex)) return texts.get(chapterIndex)
      const chapter = index.chapters[chapterIndex]
      if (!chapter) throw new AppError('INDEX_CORRUPT', '本地索引引用了不存在的章节，请点击“重建索引”。', 409)
      let text
      try {
        text = await fs.readFile(this.chapterPath(dir, chapter.file), 'utf8')
      } catch {
        throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法生成第 ${chapterIndex + 1} 章的预览。`, 500)
      }
      texts.set(chapterIndex, text)
      return text
    }

    const hits = []
    for (let i = 0; i < occurrences.length && i < limit; i += 1) {
      const occurrence = occurrences[i]
      const text = await readChapter(occurrence.chapterIndex)
      if (occurrence.start < 0 || occurrence.end > text.length || occurrence.start >= occurrence.end) {
        throw new AppError('INDEX_STALE', '索引位置与章节文本不一致，请点击“重建索引”。', 409)
      }
      const chapter = index.chapters[occurrence.chapterIndex]
      const chapterInfo = outline.chapters[occurrence.chapterIndex]
      const hit = {
        id: `loc-${occurrence.chapterIndex}-${occurrence.start}-${occurrence.end}`,
        order: i + 1,
        chapterIndex: occurrence.chapterIndex,
        chapterNumber: occurrence.chapterIndex + 1,
        chapterTitle: chapter.title ?? null,
        chapterLabel: chapterInfo ? chapterInfo.chapterLabel : `目录单元 ${occurrence.chapterIndex + 1}`,
        start: occurrence.start,
        end: occurrence.end,
        chapterChar: occurrence.start + 1,
        chapterLength: text.length,
        globalChar: (globalStarts[occurrence.chapterIndex] ?? 0) + occurrence.start + 1,
        preview: buildPreview(text, occurrence.start, occurrence.end, radius),
        previewRadius: radius,
      }
      if (!approximate && occurrence.term !== qNorm && displayByNormalized.has(occurrence.term)) {
        hit.term = displayByNormalized.get(occurrence.term)
      }
      if (occurrence.approximate) {
        hit.approximate = true
        hit.coverage = occurrence.coverage
      }
      hits.push(hit)
    }

    return {
      query,
      normalizedQuery: qNorm,
      mode: approximate ? 'approximate' : isPassage ? 'passage' : 'keyword',
      approximate,
      total,
      limit,
      truncated: !approximate && occurrences.length > limit,
      matchedProfiles: matchedProfiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        aliases: Array.isArray(profile.aliases) ? profile.aliases : [],
      })),
      previewRadius: radius,
      maxChapter,
      hits,
    }
  }

  /**
   * Rank short keyword combinations into passage candidates. The pure scorer
   * lives in keyword-search.js; this method scopes it to allowed chapters,
   * hydrates previews from the real chapter text and attaches chapter labels.
   */
  async locateKeywords(bookId, rawKeywords, options = {}) {
    const keywords = (Array.isArray(rawKeywords) ? rawKeywords : [])
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim())
    if (keywords.length === 0) throw new AppError('QUERY_REQUIRED', 'keywords 至少需要一个非空关键词。', 400)
    if (keywords.length > 8) throw new AppError('KEYWORDS_INVALID', 'keywords 最多 8 个。', 400)
    const limit = clamp(Number.isFinite(options.limit) ? Math.trunc(options.limit) : 8, 1, 20)
    const radius = clamp(Number.isFinite(options.radius) ? Math.trunc(options.radius) : 180, 0, 600)
    const maxChapter = Number.isInteger(options.maxChapter) && options.maxChapter > 0 ? options.maxChapter : null
    const allowedChapters = options.allowedChapters instanceof Set
      ? options.allowedChapters
      : (Array.isArray(options.allowedChapters) ? new Set(options.allowedChapters) : null)
    const { dir, chapters } = await this._loadBook(bookId)
    const outline = buildChapterOutline(chapters)
    const index = await this._readIndex(dir)
    let effectiveAllowed = null
    if (maxChapter !== null || allowedChapters !== null) {
      effectiveAllowed = new Set()
      for (let ci = 0; ci < outline.chapters.length; ci += 1) {
        if ((maxChapter === null || ci < maxChapter) && (allowedChapters === null || allowedChapters.has(ci))) {
          effectiveAllowed.add(ci)
        }
      }
    }
    const found = findKeywordCandidates(index, keywords, { limit, allowedChapters: effectiveAllowed })
    const globalStarts = chapterStartOffsets(index)
    const texts = new Map()
    const readChapter = async (chapterIndex) => {
      if (texts.has(chapterIndex)) return texts.get(chapterIndex)
      const chapter = index.chapters[chapterIndex]
      if (!chapter) throw new AppError('INDEX_CORRUPT', '本地索引引用了不存在的章节，请点击“重建索引”。', 409)
      let text
      try {
        text = await fs.readFile(this.chapterPath(dir, chapter.file), 'utf8')
      } catch {
        throw new AppError('CHAPTER_MISSING', `章节文本缺失，无法生成目录单元 ${chapterIndex + 1} 的关键词预览。`, 500)
      }
      texts.set(chapterIndex, text)
      return text
    }
    const hits = []
    for (let i = 0; i < found.hits.length; i += 1) {
      const candidate = found.hits[i]
      const text = await readChapter(candidate.chapterIndex)
      if (!Number.isInteger(candidate.start) || !Number.isInteger(candidate.end)
        || candidate.start < 0 || candidate.end > text.length || candidate.end <= candidate.start) {
        throw new AppError('INDEX_STALE', '索引位置与章节文本不一致，请点击“重建索引”。', 409)
      }
      const chapter = index.chapters[candidate.chapterIndex]
      const info = outline.chapters[candidate.chapterIndex]
      const previewRadius = Math.max(
        radius,
        Number.isFinite(candidate.start - candidate.windowStart) ? candidate.start - candidate.windowStart : 0,
        Number.isFinite(candidate.windowEnd - candidate.end) ? candidate.windowEnd - candidate.end : 0,
      )
      hits.push({
        id: `kw-${candidate.chapterIndex}-${candidate.start}-${candidate.end}`,
        order: i + 1,
        term: candidate.term,
        matchedKeywords: candidate.matchedKeywords,
        missingKeywords: candidate.missingKeywords,
        score: candidate.score,
        coverage: candidate.coverage,
        chapterIndex: candidate.chapterIndex,
        chapterNumber: candidate.chapterIndex + 1,
        chapterTitle: chapter.title ?? null,
        chapterLabel: info ? info.chapterLabel : `目录单元 ${candidate.chapterIndex + 1}`,
        start: candidate.start,
        end: candidate.end,
        chapterChar: candidate.start + 1,
        chapterLength: text.length,
        globalChar: (globalStarts[candidate.chapterIndex] ?? 0) + candidate.start + 1,
        preview: buildPreview(text, candidate.start, candidate.end, Math.min(600, previewRadius)),
        previewRadius,
        windowStart: candidate.windowStart,
        windowEnd: candidate.windowEnd,
      })
    }
    return {
      query: typeof options.query === 'string' && options.query.trim()
        ? options.query.trim()
        : found.keywords.join(' · '),
      mode: 'keywords',
      approximate: false,
      total: found.total,
      limit,
      truncated: found.total > hits.length,
      matchedProfiles: [],
      previewRadius: radius,
      keywords: found.keywords,
      notes: found.notes,
      maxChapter,
      hits,
    }
  }

  /** Saved character profiles for one book (newest files are ordinary JSON). */
  async listProfiles(bookId) {
    const { dir } = await this._loadBook(bookId)
    let entries = []
    try {
      entries = await fs.readdir(path.join(dir, 'characters'), { withFileTypes: true })
    } catch (error) {
      if (error && error.code === 'ENOENT') return { profiles: [], warnings: [] }
      throw new AppError('PROFILES_UNREADABLE', '无法读取这本书的人物档案目录。', 500)
    }
    const profiles = []
    const warnings = []
    const names = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))
    for (const name of names) {
      try {
        const profile = await readJsonFile(path.join(dir, 'characters', name))
        if (!profile || typeof profile !== 'object' || typeof profile.id !== 'string'
          || typeof profile.name !== 'string' || !profile.name.trim()) {
          warnings.push({ file: name, message: '人物档案缺少必要字段，已跳过。' })
          continue
        }
        profiles.push(profile)
      } catch {
        warnings.push({ file: name, message: '人物档案文件损坏，已跳过。' })
      }
    }
    profiles.sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
    return { profiles, warnings }
  }

  /** Persist one profile inside its book folder, atomically. */
  async saveProfile(bookId, profile) {
    if (!profile || typeof profile !== 'object') throw new AppError('PROFILE_INVALID', '人物档案内容无效。', 400)
    if (!isSafeProfileId(profile.id)) throw new AppError('PROFILE_INVALID', '人物档案标识无效。', 400)
    if (typeof profile.name !== 'string' || !profile.name.trim()) throw new AppError('PROFILE_INVALID', '人物档案缺少姓名。', 400)
    const { dir } = await this._loadBook(bookId)
    const file = path.join(dir, 'characters', `${profile.id}.json`)
    await atomicWriteJson(file, profile)
    return profile
  }
}

/** Create the library over a plugin data directory. */
export function createLibrary({
  dataDir = path.join(resolveDshHome(), 'epub-character-search'),
  sessionBindingsFile,
  capabilitiesFile,
  pluginVersion,
} = {}) {
  return new Library(dataDir, { sessionBindingsFile, capabilitiesFile, pluginVersion })
}
