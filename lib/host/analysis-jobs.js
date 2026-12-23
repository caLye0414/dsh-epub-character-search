/**
 * Host-owned background AI analysis jobs.
 *
 * A job starts from POST /analyze and keeps running after that response is
 * sent or its connection closes. Searching another character, switching books
 * or leaving the plugin page therefore no longer interrupts the model call:
 * the page polls /analysis-status for snapshots and reconnects after a reload.
 *
 * Jobs live in this host process only. A DSH restart or plugin unload
 * interrupts unfinished jobs; profiles that were already saved stay on disk.
 */
import { analyzeCharacter } from './analysis.js'
import { AppError, cleanString, normalizeText, randomToken } from './util.js'

export const ANALYSIS_JOB_RETENTION_MS = 30 * 60 * 1000
const DEFAULT_MAX_JOBS = 100

function failureSnapshot(error) {
  if (error instanceof AppError) {
    const snapshot = { code: error.code, message: error.message }
    if (error.details !== undefined) snapshot.details = error.details
    return snapshot
  }
  return { code: 'INTERNAL_ERROR', message: '插件内部处理失败，请稍后重试或查看 DSH 日志。' }
}

/** A JSON-safe view of one job; never exposes the abort controller. */
function publicJob(job) {
  return {
    id: job.id,
    bookId: job.bookId,
    bookTitle: job.bookTitle,
    query: job.query,
    profileId: job.profileId,
    status: job.status,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    profile: job.profile,
    evidenceScope: job.evidenceScope,
    error: job.error,
  }
}

/**
 * @param {{ library: any, getLlm?: () => any, getDefaultModel?: () => any,
 *           logger?: any, now?: () => number, retentionMs?: number, maxJobs?: number }} options
 */
export function createAnalysisJobManager({
  library,
  getLlm,
  getDefaultModel,
  logger,
  now = () => Date.now(),
  retentionMs = ANALYSIS_JOB_RETENTION_MS,
  maxJobs = DEFAULT_MAX_JOBS,
}) {
  const jobs = new Map()
  const controllers = new Map()
  // Start requests waiting for the book lookup, before their job exists.
  // Checked and filled synchronously so two identical requests cannot both
  // pass the "is one already running?" test during that await.
  const pendingStarts = []
  let disposed = false

  function logUnexpected(error) {
    try {
      if (logger && typeof logger.error === 'function') logger.error('[epub-character-search]', error)
      else console.error('[epub-character-search]', error)
    } catch {
      // Logging must never replace the job's error snapshot.
    }
  }

  function stamp() {
    return new Date(now()).toISOString()
  }

  function prune() {
    const current = now()
    for (const [id, job] of [...jobs]) {
      if (job.status === 'running') continue
      const finished = Date.parse(job.finishedAt || '')
      if (Number.isFinite(finished) && current - finished > retentionMs) jobs.delete(id)
    }
    if (jobs.size <= maxJobs) return
    const ended = [...jobs.values()]
      .filter((job) => job.status !== 'running')
      .sort((a, b) => Date.parse(a.finishedAt || '') - Date.parse(b.finishedAt || ''))
    for (const job of ended) {
      if (jobs.size <= maxJobs) break
      jobs.delete(job.id)
    }
  }

  /** Recent job snapshots, oldest first. Rows still running are never pruned. */
  function list({ bookId } = {}) {
    prune()
    const result = []
    for (const job of jobs.values()) {
      if (typeof bookId === 'string' && bookId && job.bookId !== bookId) continue
      result.push(publicJob(job))
    }
    result.sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)) || String(a.id).localeCompare(String(b.id)))
    return result
  }

  function get(jobId) {
    prune()
    const job = jobs.get(jobId)
    return job ? publicJob(job) : null
  }

  /** Reuse an in-flight job for the same character instead of calling twice. */
  function findRunning(bookId, normalizedQuery, profileId) {
    for (const job of jobs.values()) {
      if (job.status !== 'running' || job.bookId !== bookId) continue
      if (profileId && job.profileId === profileId) return job
      if (normalizedQuery && normalizeText(job.query) === normalizedQuery) return job
    }
    return null
  }

  async function start({ bookId, query: rawQuery, profileId } = {}) {
    if (disposed) throw new AppError('PLUGIN_UNLOADING', 'EPUB 插件正在停止，无法开始新的 AI 分析。', 503)
    const query = cleanString(typeof rawQuery === 'string' ? rawQuery : '', 200)
    if (!query) throw new AppError('QUERY_REQUIRED', '缺少要分析的人物称呼，无法分析。', 400)
    if (typeof bookId !== 'string' || !bookId) throw new AppError('BOOK_NOT_FOUND', '未找到这本书，可能已从书库移走。', 404)
    const requestedProfileId = typeof profileId === 'string' && profileId ? profileId : null
    const normalizedQuery = normalizeText(query)

    const existing = findRunning(bookId, normalizedQuery, requestedProfileId)
    if (existing) return publicJob(existing)

    const pending = pendingStarts.find((entry) => entry.bookId === bookId
      && (entry.normalizedQuery === normalizedQuery
        || (requestedProfileId && entry.profileId === requestedProfileId)))
    if (pending) return pending.promise

    const entry = { bookId, normalizedQuery, profileId: requestedProfileId, promise: null }
    // Reserve before starting the body: even a synchronous throw from the
    // book lookup must find this entry to remove in its finally block.
    pendingStarts.push(entry)
    entry.promise = (async () => {
      try {
        let bookTitle = ''
        const payload = await library.getBook(bookId)
        bookTitle = typeof payload?.book?.title === 'string' ? payload.book.title : ''
        if (disposed) throw new AppError('PLUGIN_UNLOADING', 'EPUB 插件正在停止，无法开始新的 AI 分析。', 503)
        const raced = findRunning(bookId, normalizedQuery, requestedProfileId)
        if (raced) return publicJob(raced)

        const id = `analysis-${randomToken(8)}`
        const job = {
          id,
          bookId,
          bookTitle,
          query,
          profileId: requestedProfileId,
          status: 'running',
          startedAt: stamp(),
          finishedAt: null,
          profile: null,
          evidenceScope: null,
          error: null,
        }
        const controller = new AbortController()
        jobs.set(id, job)
        controllers.set(id, controller)
        prune()

        // Deliberately detached from the HTTP request: the job owns its signal.
        ;(async () => {
          try {
            const result = await analyzeCharacter({
              library,
              llm: getLlm?.(),
              defaultModel: getDefaultModel?.(),
              bookId,
              query,
              profileId: requestedProfileId || undefined,
              signal: controller.signal,
            })
            if (job.status !== 'running') return
            job.profile = result.profile
            job.evidenceScope = result.evidenceScope ?? null
            job.status = 'done'
          } catch (error) {
            if (job.status !== 'running') return
            job.status = 'error'
            job.error = failureSnapshot(error)
            if (!(error instanceof AppError)) logUnexpected(error)
          } finally {
            if (controllers.get(id) === controller) controllers.delete(id)
            if (!job.finishedAt) job.finishedAt = stamp()
            prune()
          }
        })()

        return publicJob(job)
      } finally {
        const index = pendingStarts.indexOf(entry)
        if (index >= 0) pendingStarts.splice(index, 1)
      }
    })()
    return entry.promise
  }

  /** Plugin unload: stop model streams owned by this process. */
  function dispose() {
    disposed = true
    for (const controller of controllers.values()) {
      try { controller.abort() } catch { /* A controller may already be settled. */ }
    }
    controllers.clear()
  }

  return { start, list, get, dispose, prune }
}
