const { useState, useEffect, useRef, useMemo } = React

const PACKAGE_NAME = '@calye0414/dsh-epub-character-search'
const PANEL_ID = 'epub-character-search'
const LOCALE_NS = 'epubCharacterSearch'
const API_BASE = '/api/epub-character-search'
const MAX_EPUB_BYTES = 300 * 1024 * 1024
const TOOL_NAME = 'epub_lookup'
const READ_TOOL_NAME = 'epub_read_context'
const SIDE_WIDTH_DEFAULT = 500
const SIDE_WIDTH_MIN = 340
const SIDE_WIDTH_MAX = 760
const SIDE_WIDTH_STORAGE_KEY = 'epubx.sideWidth.v1'

// Chat tool cards publish a small navigation intent before selecting this
// plugin's main panel. The page takes it on mount, or receives it live when it
// is already mounted. No session log or workspace file is involved.
const pageIntentBus = {
  pending: null,
  listeners: new Set(),
  publish(intent) {
    if (!intent || typeof intent !== 'object') return
    this.pending = intent
    for (const listener of [...this.listeners]) {
      try { listener(intent) } catch { /* A stale mount must not block navigation. */ }
    }
  },
  take() {
    const intent = this.pending
    this.pending = null
    return intent
  },
  subscribe(listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  },
}

function clampSideWidth(value, maxWidth = SIDE_WIDTH_MAX) {
  const ceiling = Math.max(SIDE_WIDTH_MIN, Math.min(SIDE_WIDTH_MAX, Math.round(maxWidth)))
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return Math.min(SIDE_WIDTH_DEFAULT, ceiling)
  return Math.min(ceiling, Math.max(SIDE_WIDTH_MIN, Math.round(numeric)))
}

function readStoredSideWidth() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return SIDE_WIDTH_DEFAULT
    const raw = window.localStorage.getItem(SIDE_WIDTH_STORAGE_KEY)
    if (raw === null) return SIDE_WIDTH_DEFAULT
    return clampSideWidth(JSON.parse(raw))
  } catch {
    return SIDE_WIDTH_DEFAULT
  }
}

class ApiError extends Error {
  constructor(code, message, status) {
    super(message || code || 'Request failed')
    this.name = 'ApiError'
    this.code = code || 'UNKNOWN'
    this.status = status || 0
  }
}

async function readApiResponse(response) {
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok || !payload || payload.ok !== true) {
    const error = payload && payload.error ? payload.error : {}
    throw new ApiError(error.code || `HTTP_${response.status}`, error.message || `HTTP ${response.status}`, response.status)
  }
  return payload
}

async function apiPost(action, payload, signal) {
  let response
  try {
    response = await fetch(`${API_BASE}/${action}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        'x-dsh-epub-search': '1',
      },
      body: JSON.stringify(payload || {}),
      signal,
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw error
    throw new ApiError('NETWORK', '', 0)
  }
  return readApiResponse(response)
}

async function apiUploadEpub(file, signal) {
  let response
  try {
    response = await fetch(`${API_BASE}/import`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/epub+zip',
        'x-dsh-epub-search': '1',
        'x-epub-filename': encodeURIComponent(file.name || 'book.epub'),
      },
      body: file,
      signal,
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw error
    throw new ApiError('NETWORK', '', 0)
  }
  return readApiResponse(response)
}

const ERROR_KEYS = {
  NETWORK: 'error.network',
  ROOT_REQUIRED: 'error.rootRequired',
  ROOT_NOT_ABSOLUTE: 'error.rootNotAbsolute',
  ROOT_TOO_BROAD: 'error.rootTooBroad',
  ROOT_NOT_DIRECTORY: 'error.rootNotDirectory',
  ROOT_MISSING: 'error.rootMissing',
  ROOT_NOT_WRITABLE: 'error.rootWritable',
  ROOT_NOT_CONFIGURED: 'error.rootMissing',
  INDEX_MISSING: 'error.indexMissing',
  INDEX_CORRUPT: 'error.indexCorrupt',
  INDEX_STALE: 'error.indexCorrupt',
  INDEX_UNREADABLE: 'error.indexCorrupt',
  CHAPTER_MISSING: 'error.chapterMissing',
  CHAPTER_INVALID: 'error.chapterInvalid',
  CHAPTER_NOT_FOUND: 'error.chapterNotFound',
  CHAPTER_AMBIGUOUS: 'error.chapterAmbiguous',
  CHAPTER_OUT_OF_RANGE: 'error.chapterOutOfRange',
  NO_ACTIVE_BOOK: 'error.noActiveBook',
  NO_BOOKS: 'error.noBooks',
  CONTEXT_RANGE_INVALID: 'error.contextRangeInvalid',
  BOOK_NOT_FOUND: 'error.bookNotFound',
  IMPORT_TOO_LARGE: 'error.importTooLarge',
  AI_MODEL_NOT_CONFIGURED: 'error.modelNotConfigured',
  AI_UNAVAILABLE: 'error.modelUnavailable',
  AI_PARSE_FAILED: 'error.aiParseFailed',
  AI_NO_EVIDENCE: 'error.aiNoEvidence',
  AI_EMPTY: 'error.aiEmpty',
  AI_NO_OCCURRENCES: 'error.aiNoOccurrences',
  AI_ABORTED: 'error.aiAborted',
  ANALYSIS_JOB_LOST: 'error.analysisJobLost',
  QUERY_REQUIRED: 'error.queryRequired',
  QUERY_EMPTY: 'error.queryEmpty',
  QUERY_TOO_LONG: 'error.queryTooLong',
  PICKER_UNAVAILABLE: 'error.pickerUnavailable',
  EPUB_INVALID: 'error.epubInvalid',
  EPUB_INVALID_ZIP: 'error.epubInvalid',
  EPUB_NO_TEXT: 'error.epubNoText',
  EPUB_ENCRYPTED: 'error.epubEncrypted',
  BOOK_CORRUPT: 'error.bookCorrupt',
  GROUP_NAME_REQUIRED: 'error.groupNameRequired',
  GROUP_NAME_TOO_LONG: 'error.groupNameTooLong',
  GROUP_NAME_DUPLICATE: 'error.groupNameDuplicate',
  GROUP_NAME_INVALID: 'error.groupNameInvalid',
  GROUP_BOOK_DUPLICATE: 'error.groupBookDuplicate',
  GROUP_ID_INVALID: 'error.groupIdInvalid',
  GROUP_VIEW_INVALID: 'error.groupViewInvalid',
  BOOK_GROUPS_INVALID: 'error.bookGroupsInvalid',
  BOOK_GROUPS_LIMIT: 'error.bookGroupsLimit',
}

function errorText(t, error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  if (error.name === 'AbortError') return t('error.aborted')
  const key = ERROR_KEYS[error.code]
  if (key) return t(key)
  if (typeof error.message === 'string' && error.message) return error.message
  return t('error.generic')
}

function normalizeKey(value) {
  return String(value == null ? '' : value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

function profileKeys(profile) {
  if (!profile || typeof profile !== 'object') return []
  const keys = [profile.name]
  if (Array.isArray(profile.aliases)) keys.push(...profile.aliases)
  if (Array.isArray(profile.analyzedFrom)) keys.push(...profile.analyzedFrom)
  else if (typeof profile.analyzedFrom === 'string') keys.push(profile.analyzedFrom)
  return keys.filter((value) => typeof value === 'string' && value.trim())
}

function profileMatchesQuery(profile, query) {
  const target = normalizeKey(query)
  if (!target) return false
  return profileKeys(profile).some((key) => normalizeKey(key) === target)
}

/** All searchable text stored in one analyzed-character archive. */
function profileArchiveTexts(profile) {
  if (!profile || typeof profile !== 'object') return []
  const texts = [...profileKeys(profile)]
  for (const fieldName of ['identity', 'appearance', 'clothing', 'personality']) {
    const field = profile[fieldName]
    if (!field || typeof field !== 'object') continue
    if (typeof field.summary === 'string') texts.push(field.summary)
    if (Array.isArray(field.evidence)) {
      for (const quote of field.evidence) if (typeof quote === 'string') texts.push(quote)
    }
  }
  if (Array.isArray(profile.relationships)) {
    for (const relationship of profile.relationships) {
      if (!relationship || typeof relationship !== 'object') continue
      if (typeof relationship.target === 'string') texts.push(relationship.target)
      if (typeof relationship.relation === 'string') texts.push(relationship.relation)
      if (Array.isArray(relationship.evidence)) {
        for (const quote of relationship.evidence) if (typeof quote === 'string') texts.push(quote)
      }
    }
  }
  return texts.filter((text) => typeof text === 'string' && text.trim())
}

/**
 * Substring match inside saved profiles only. One or two characters are valid,
 * aliases are included, and longer queries may match any archived field.
 */
function profileMatchesArchive(profile, query) {
  const target = normalizeKey(query)
  if (!target) return true
  return profileArchiveTexts(profile).some((text) => normalizeKey(text).includes(target))
}

// ── Background AI analysis jobs ─────────────────────────────────────────────
// The host owns the model call; the page keeps job snapshots so searching
// another character, switching books or leaving the panel never interrupts it.

const ANALYSIS_JOB_POLL_MS = 900
const ANALYSIS_JOB_TERMINAL = new Set(['done', 'error'])

function analysisJobFinished(job) {
  return Boolean(job && typeof job === 'object' && ANALYSIS_JOB_TERMINAL.has(job.status))
}

function analysisJobStart(job) {
  const value = Date.parse(job && job.startedAt)
  return Number.isFinite(value) ? value : 0
}

/**
 * Merge fresh host job snapshots into the list this page already knows.
 * A terminal snapshot always wins over a stale running one for the same id.
 * Jobs missing from a status response stay in the page's list until reload,
 * so a transient response cannot make a just-finished result vanish.
 */
function mergeAnalysisJobs(previous, incoming) {
  const byId = new Map()
  for (const job of Array.isArray(previous) ? previous : []) {
    if (job && typeof job === 'object' && typeof job.id === 'string') byId.set(job.id, job)
  }
  for (const job of Array.isArray(incoming) ? incoming : []) {
    if (!job || typeof job !== 'object' || typeof job.id !== 'string') continue
    const existing = byId.get(job.id)
    if (existing && analysisJobFinished(existing) && !analysisJobFinished(job)) continue
    byId.set(job.id, job)
  }
  return [...byId.values()].sort((a, b) => analysisJobStart(a) - analysisJobStart(b) || String(a.id).localeCompare(String(b.id)))
}

// A full status snapshot is authoritative about jobs the host still has. If
// a running job is missing from it long after it started (DSH restarted or
// the plugin was reloaded), stop pretending it still runs: surface an error
// and let polling settle instead of spinning forever.
const ANALYSIS_JOB_LOST_GRACE_MS = 3000

function reconcileAnalysisJobs(previous, incoming, now = Date.now(), graceMs = ANALYSIS_JOB_LOST_GRACE_MS) {
  const merged = mergeAnalysisJobs(previous, incoming)
  const present = new Set()
  for (const job of Array.isArray(incoming) ? incoming : []) {
    if (job && typeof job === 'object' && typeof job.id === 'string') present.add(job.id)
  }
  return merged.map((job) => {
    if (!job || job.status !== 'running' || present.has(job.id)) return job
    if (now - analysisJobStart(job) <= graceMs) return job
    return {
      ...job,
      status: 'error',
      error: { code: 'ANALYSIS_JOB_LOST', message: '' },
      finishedAt: new Date(now).toISOString(),
    }
  })
}

/**
 * Whether a job speaks for the character the reader is looking at: the same
 * typed name, or a saved profile this job was started for (name / alias).
 */
function analysisJobMatchesQuery(job, query, profiles) {
  if (!job || typeof job !== 'object') return false
  const target = normalizeKey(query)
  if (!target) return false
  if (normalizeKey(job.query) === target) return true
  const candidates = []
  if (job.profile && typeof job.profile === 'object') candidates.push(job.profile)
  if (typeof job.profileId === 'string' && Array.isArray(profiles)) {
    const profile = profiles.find((item) => item && item.id === job.profileId)
    if (profile) candidates.push(profile)
  }
  return candidates.some((profile) => profileMatchesQuery(profile, query))
}

/** The latest (most recently started) job for the requested character. */
function latestAnalysisJob(jobs, bookId, query, profiles) {
  if (!bookId || !query || !Array.isArray(jobs)) return null
  let found = null
  for (const job of jobs) {
    if (!job || job.bookId !== bookId) continue
    if (!analysisJobMatchesQuery(job, query, profiles)) continue
    if (!found || analysisJobStart(job) >= analysisJobStart(found)) found = job
  }
  return found
}

/** The shape HitCard already understands: { status, profile?, error?, job? }. */
function analysisStateForQuery(jobs, bookId, query, profiles) {
  const job = latestAnalysisJob(jobs, bookId, query, profiles)
  if (!job) return { status: 'idle' }
  if (job.status === 'running') return { status: 'running', job }
  if (job.status === 'error') {
    return { status: 'error', error: job.error || { code: 'AI_FAILED', message: '' }, job }
  }
  if (job.status === 'done' && job.profile) return { status: 'done', profile: job.profile, job }
  return { status: 'idle' }
}

/** Replace one saved profile in the list, keeping the existing name ordering. */
function mergeProfileIntoSavedList(profiles, profile) {
  if (!profile || typeof profile !== 'object' || typeof profile.id !== 'string') return profiles
  const rest = (Array.isArray(profiles) ? profiles : []).filter((item) => !item || item.id !== profile.id)
  return [...rest, profile].sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
}

function profileUpdatedTime(profile) {
  const value = Date.parse(profile && profile.updatedAt)
  return Number.isFinite(value) ? value : 0
}

/**
 * Union two saved-profile lists by id. A profiles request that was read
 * before a background job finished can arrive after that job's profile was
 * merged into state; keeping the newer updatedAt stops the stale list from
 * hiding the just-saved profile.
 */
function mergeSavedProfiles(previous, incoming) {
  const byId = new Map()
  for (const list of [previous, incoming]) {
    for (const profile of Array.isArray(list) ? list : []) {
      if (!profile || typeof profile !== 'object' || typeof profile.id !== 'string') continue
      const existing = byId.get(profile.id)
      if (!existing || profileUpdatedTime(profile) >= profileUpdatedTime(existing)) byId.set(profile.id, profile)
    }
  }
  return [...byId.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
}

/**
 * Saved profiles are grouped by book id. A response or a finished background
 * job only ever merges into the bucket of the book it belongs to, so profiles
 * from different books can never be mixed into one list by a late response
 * or by switching books while a request is still in flight.
 */
function mergeProfilesForBook(profilesByBook, bookId, incoming) {
  const current = profilesByBook && typeof profilesByBook === 'object' && !Array.isArray(profilesByBook)
    ? profilesByBook
    : {}
  if (typeof bookId !== 'string' || !bookId) return current
  const previous = Array.isArray(current[bookId]) ? current[bookId] : []
  const merged = mergeSavedProfiles(previous, incoming)
  if (merged.length === previous.length && merged.every((profile, index) => profile === previous[index])) return current
  return { ...current, [bookId]: merged }
}

/** Profiles visible for one book only; another book's bucket is never returned. */
function savedProfilesForBook(profilesByBook, bookId) {
  if (typeof bookId !== 'string' || !bookId) return []
  if (!profilesByBook || typeof profilesByBook !== 'object' || Array.isArray(profilesByBook)) return []
  const list = profilesByBook[bookId]
  return Array.isArray(list) ? list : []
}

const ANALYSIS_DISMISSED_STORAGE_KEY = 'epubx.analysisDismissed.v1'

function normalizeDismissedAnalysisJobs(value) {
  const result = {}
  const keys = Array.isArray(value) ? value : (value && typeof value === 'object' ? Object.keys(value) : [])
  for (const key of keys) {
    if (typeof key === 'string' && key && (!value || typeof value === 'object')) result[key] = true
  }
  return result
}

/** Dismissed job notices survive leaving/returning to the page in this tab. */
function readStoredDismissedAnalysisJobs() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return {}
    const raw = window.sessionStorage.getItem(ANALYSIS_DISMISSED_STORAGE_KEY)
    if (!raw) return {}
    return normalizeDismissedAnalysisJobs(JSON.parse(raw))
  } catch {
    return {}
  }
}

function storeDismissedAnalysisJobs(map) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    const ids = Object.keys(map && typeof map === 'object' ? map : {}).filter((key) => map[key]).slice(-100)
    window.sessionStorage.setItem(ANALYSIS_DISMISSED_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage may be unavailable (private mode/quota); dismissal still holds in memory.
  }
}

function formatNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  return Math.round(number).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatDateTime(iso) {
  if (!iso || typeof iso !== 'string') return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function chapterTextValue(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function clipChapterTitle(title, max = 48) {
  const chars = Array.from(String(title == null ? '' : title))
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('')
}

// Many tables of contents already carry a printed number ("第一章 …",
// "Chapter 3", "12、标题"); those titles are shown as written.
function looksLikeNumberedChapter(title) {
  const value = String(title || '').trim()
  return /^第\s*[0-9０-９零〇一二三四五六七八九十百千万两]+\s*[章节回卷篇部话]/.test(value)
    || /^(chapter|ch\.?)\s*[0-9０-９]+/i.test(value)
    || /^[0-9０-９]+\s*[.、:：]/.test(value)
}

function chapterDisplayTitle(t, title) {
  const raw = typeof title === 'string' ? title.trim() : ''
  if (!raw) return t('chapter.untitled')
  // A title that is only a number is a printed chapter number, not a unit number.
  if (/^[0-9０-９]+$/.test(raw) || /^[零〇一二三四五六七八九十百千万两]+$/.test(raw)) {
    return t('chapter.printedNumber', { n: raw })
  }
  const clipped = clipChapterTitle(raw)
  return looksLikeNumberedChapter(clipped) ? clipped : t('chapter.quotedTitle', { title: clipped })
}

function unitOnlyLabel(t, number) {
  const unit = Number(number)
  if (!Number.isFinite(unit) || unit < 1) return ''
  return t('chapter.unitOnly', { number: Math.trunc(unit) })
}

/**
 * Human-readable chapter label. A table-of-contents unit is never called
 * "chapter N": the backend `chapterLabel` always wins, and the local fallback
 * keeps the same "目录单元 N · <title>" shape for payloads that lack it.
 */
function chapterDisplay(t, number, title, label) {
  const explicit = chapterTextValue(label)
  if (explicit) return explicit
  const body = chapterDisplayTitle(t, title)
  const unit = Number(number)
  if (!Number.isFinite(unit) || unit < 1) return body
  return t('chapter.unitLabel', { number: Math.trunc(unit), title: body })
}

function normalizeReadingContext(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  const rawActive = value.activeBook && typeof value.activeBook === 'object' && typeof value.activeBook.id === 'string'
    ? value.activeBook
    : null
  const activeBook = rawActive ? {
    id: rawActive.id,
    title: typeof rawActive.title === 'string' ? rawActive.title : '',
    chapterCount: Number(rawActive.chapterCount) || 0,
    progressChapterLabel: chapterTextValue(rawActive.progressChapterLabel) || null,
  } : null
  return {
    activeBookId: activeBook ? activeBook.id : null,
    activeBook,
    explicit: Boolean(value.explicit),
    progressChapter: Number.isInteger(value.progressChapter) ? value.progressChapter : null,
    progressChapterLabel: chapterTextValue(value.progressChapterLabel) || (activeBook ? activeBook.progressChapterLabel : null) || null,
    books: Array.isArray(value.books) ? value.books.filter((book) => book && typeof book.id === 'string') : [],
  }
}

function normalizeState(payload) {
  return {
    configured: Boolean(payload.configured),
    libraryRoot: payload.libraryRoot || null,
    suggestedRoot: payload.suggestedRoot || '',
    rootExists: Boolean(payload.rootExists),
    rootWritable: Boolean(payload.rootWritable),
    books: Array.isArray(payload.books) ? payload.books : [],
    warnings: Array.isArray(payload.warnings) ? payload.warnings : [],
    readingContext: normalizeReadingContext(payload.readingContext),
    bookGroups: normalizeBookGroups(payload.bookGroups),
  }
}

const BOOK_GROUPS_SCHEMA = 1
const BOOK_GROUP_NAME_LIMIT = 40
const BOOK_GROUPS_LIMIT = 100
const BOOK_GROUP_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/

/**
 * Shape display-only categories for rendering/saving. A book can be in at
 * most one category; the ungrouped shelf is derived from everything else.
 */
function normalizeBookGroups(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const groups = []
  const seenIds = new Set()
  const assigned = new Set()
  for (const item of Array.isArray(source.groups) ? source.groups : []) {
    if (groups.length >= BOOK_GROUPS_LIMIT) break
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    if (typeof item.id !== 'string' || !BOOK_GROUP_ID_PATTERN.test(item.id) || seenIds.has(item.id)) continue
    if (typeof item.name !== 'string') continue
    const name = Array.from(item.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim())
      .slice(0, BOOK_GROUP_NAME_LIMIT).join('')
    if (!name || groups.some((group) => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue
    const bookIds = []
    for (const bookId of Array.isArray(item.bookIds) ? item.bookIds : []) {
      if (typeof bookId !== 'string' || !bookId || assigned.has(bookId)) continue
      assigned.add(bookId)
      bookIds.push(bookId)
    }
    seenIds.add(item.id)
    groups.push({ id: item.id, name, bookIds })
  }
  return {
    schema: BOOK_GROUPS_SCHEMA,
    groups,
    viewMode: source.viewMode === 'grouped' ? 'grouped' : 'flat',
  }
}

/** Folders shown in the grouped book picker, in saved order. */
function bookGroupShelves(books, rawBookGroups) {
  const list = Array.isArray(books) ? books.filter((book) => book && typeof book.id === 'string') : []
  const byId = new Map(list.map((book) => [book.id, book]))
  const placed = new Set()
  const shelves = normalizeBookGroups(rawBookGroups).groups.map((group) => {
    const members = []
    for (const bookId of group.bookIds) {
      const book = byId.get(bookId)
      if (!book || placed.has(bookId)) continue
      placed.add(bookId)
      members.push(book)
    }
    return { id: group.id, name: group.name, kind: 'group', books: members }
  })
  return {
    shelves,
    ungrouped: { id: '__ungrouped__', name: null, kind: 'ungrouped', books: list.filter((book) => !placed.has(book.id)) },
  }
}

function bookGroupIdFor(rawBookGroups, bookId) {
  const group = normalizeBookGroups(rawBookGroups).groups.find((item) => item.bookIds.includes(bookId))
  return group ? group.id : null
}

function createBookGroupId() {
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * The book whose profiles should be opened first: the saved current chat book
 * when it is still in the library, otherwise the first listed book. Merely
 * opening the plugin page never changes the saved chat book.
 */
function preferredBookId(state) {
  if (!state || !Array.isArray(state.books) || state.books.length === 0) return null
  const reading = normalizeReadingContext(state.readingContext)
  const activeId = reading.activeBookId
  if (activeId && state.books.some((book) => book && book.id === activeId)) return activeId
  const first = state.books[0]
  return first && typeof first.id === 'string' ? first.id : null
}

function analysisSuccessText(t, profile) {
  const analysis = profile && profile.analysis ? profile.analysis : {}
  const scope = analysis.evidenceScope || {}
  const params = {
    name: profile ? profile.name : '',
    provider: analysis.provider || '',
    model: analysis.model || '',
    count: scope.excerptCount || 0,
    chars: formatNumber(scope.evidenceChars || 0),
    bookChars: formatNumber(scope.bookChars || 0),
  }
  return scope.mode === 'full' ? t('ai.successFull', params) : t('ai.successExcerpts', params)
}

function Icon({ name, size = 16 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: 'false',
    style: { display: 'block', flex: 'none' },
  }
  switch (name) {
    case 'search':
      return h('svg', common, h('circle', { cx: 10.8, cy: 10.8, r: 6.4 }), h('path', { d: 'M15.6 15.6L20.5 20.5' }))
    case 'book':
      return h('svg', common,
        h('path', { d: 'M12 6.5C10.1 5.3 7.6 5 4.5 5.8V18C7.6 17.2 10.1 17.5 12 18.8C13.9 17.5 16.4 17.2 19.5 18V5.8C16.4 5 13.9 5.3 12 6.5Z' }),
        h('path', { d: 'M12 6.5V18.8' }))
    case 'folder':
      return h('svg', common,
        h('path', { d: 'M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.2L11.2 8H18.5C19.6 8 20.5 8.9 20.5 10V17.3C20.5 18.4 19.6 19.3 18.5 19.3H5.5C4.4 19.3 3.5 18.4 3.5 17.3V7.5Z' }))
    case 'plus':
      return h('svg', common, h('path', { d: 'M12 5V19' }), h('path', { d: 'M5 12H19' }))
    case 'pencil':
      return h('svg', common,
        h('path', { d: 'M4.5 19.5L5.3 15.6L16.1 4.8L19.2 7.9L8.4 18.7L4.5 19.5Z' }),
        h('path', { d: 'M13.7 7.2L16.8 10.3' }))
    case 'trash':
      return h('svg', common,
        h('path', { d: 'M4.8 6.8H19.2' }),
        h('path', { d: 'M9.2 6.8V4.5H14.8V6.8' }),
        h('path', { d: 'M6.8 6.8L7.8 19.5H16.2L17.2 6.8' }),
        h('path', { d: 'M10.2 10.2V16' }), h('path', { d: 'M13.8 10.2V16' }))
    case 'upload':
      return h('svg', common,
        h('path', { d: 'M12 15.5V4.8' }),
        h('path', { d: 'M7.8 8.8L12 4.6L16.2 8.8' }),
        h('path', { d: 'M4.5 15.3V17.5C4.5 18.6 5.4 19.5 6.5 19.5H17.5C18.6 19.5 19.5 18.6 19.5 17.5V15.3' }))
    case 'sparkle':
      return h('svg', common,
        h('path', { d: 'M11 3.8L12.7 8.8L17.7 10.5L12.7 12.2L11 17.2L9.3 12.2L4.3 10.5L9.3 8.8L11 3.8Z' }),
        h('path', { d: 'M18.3 15.4L19 17.2L20.8 17.9L19 18.6L18.3 20.4L17.6 18.6L15.8 17.9L17.6 17.2L18.3 15.4Z' }))
    case 'settings':
      return h('svg', common,
        h('path', { d: 'M4.5 7H13' }), h('circle', { cx: 16.5, cy: 7, r: 2.2 }), h('path', { d: 'M18.7 7H19.5' }),
        h('path', { d: 'M4.5 12H7.5' }), h('circle', { cx: 11, cy: 12, r: 2.2 }), h('path', { d: 'M13.2 12H19.5' }),
        h('path', { d: 'M4.5 17H12.5' }), h('circle', { cx: 16, cy: 17, r: 2.2 }), h('path', { d: 'M18.2 17H19.5' }))
    case 'refresh':
      return h('svg', common,
        h('path', { d: 'M19.2 11.2C18.8 7.6 15.8 4.8 12.1 4.8C8.8 4.8 6.1 7 5.2 10' }),
        h('path', { d: 'M4.8 12.8C5.2 16.4 8.2 19.2 11.9 19.2C15.2 19.2 17.9 17 18.8 14' }),
        h('path', { d: 'M4.6 6.3L5.2 10L8.9 9.4' }),
        h('path', { d: 'M19.4 17.7L18.8 14L15.1 14.6' }))
    case 'chevronLeft':
      return h('svg', common, h('path', { d: 'M14.5 6.5L9 12L14.5 17.5' }))
    case 'chevronRight':
      return h('svg', common, h('path', { d: 'M9.5 6.5L15 12L9.5 17.5' }))
    case 'chevronDown':
      return h('svg', common, h('path', { d: 'M6.5 9.5L12 15L17.5 9.5' }))
    case 'close':
      return h('svg', common, h('path', { d: 'M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5' }))
    case 'lock':
      return h('svg', common,
        h('rect', { x: 5.5, y: 10.3, width: 13, height: 9.2, rx: 2.2 }),
        h('path', { d: 'M8.3 10.3V8.2C8.3 6 10 4.5 12 4.5C14 4.5 15.7 6 15.7 8.2V10.3' }))
    case 'people':
      return h('svg', common,
        h('circle', { cx: 9.2, cy: 8.3, r: 3.1 }),
        h('path', { d: 'M3.8 19C4.1 15.8 6.3 14 9.2 14C12.1 14 14.3 15.8 14.6 19' }),
        h('path', { d: 'M15.5 5.6C17.2 5.8 18.5 7.2 18.5 9C18.5 10.4 17.7 11.5 16.5 12.1' }),
        h('path', { d: 'M17.2 14.4C19 15.1 20.1 16.7 20.3 19' }))
    case 'info':
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8.5 }), h('path', { d: 'M12 10.8V16.3' }), h('circle', { cx: 12, cy: 7.9, r: 0.7, fill: 'currentColor', stroke: 'none' }))
    case 'check':
      return h('svg', common, h('path', { d: 'M5 12.5L9.5 17L19 7.5' }))
    case 'arrowUpRight':
      return h('svg', common, h('path', { d: 'M7 17L17 7' }), h('path', { d: 'M8.5 7H17V15.5' }))
    case 'resize':
      return h('svg', common, h('path', { d: 'M9 6L9 18' }), h('path', { d: 'M15 6L15 18' }))
    case 'warn':
      return h('svg', common, h('path', { d: 'M12 4.5L21 19.5H3L12 4.5Z' }), h('path', { d: 'M12 10V14' }), h('circle', { cx: 12, cy: 16.6, r: 0.7, fill: 'currentColor', stroke: 'none' }))
    default:
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
  }
}

function ProgressBar({ label }) {
  return h('div', { className: 'epubx-progress', role: 'progressbar', 'aria-label': label },
    h('div', { className: 'epubx-progress-bar' }))
}

function NoticeBanner({ notice, onDismiss, t }) {
  if (!notice) return null
  const kind = notice.kind || 'info'
  const iconName = kind === 'success' ? 'check' : kind === 'error' ? 'warn' : kind === 'warn' ? 'warn' : 'info'
  return h('div', {
    className: `epubx-banner epubx-banner-${kind}`,
    role: kind === 'error' ? 'alert' : 'status',
  },
  h('span', { className: 'epubx-banner-icon' }, h(Icon, { name: iconName, size: 15 })),
  h('span', { className: 'epubx-banner-text' }, notice.text),
  onDismiss && h('button', {
    type: 'button', className: 'epubx-banner-close', onClick: onDismiss, 'aria-label': t('banner.dismiss'), title: t('banner.dismiss'),
  }, h(Icon, { name: 'close', size: 14 })))
}
