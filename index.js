/**
 * Host half of EPUB 人物检索（本地索引）.
 *
 * The page and this Host entry share one private same-origin endpoint under
 * the existing DSH web server. Routes are registered under this plugin's
 * context effect and disappear when the plugin is unloaded. The model service
 * is looked up only inside the explicit /analyze action; no other action
 * touches it.
 */
import path from 'node:path'
import { registerAgentIntegration } from './lib/host/agent.js'
import { createAnalysisJobManager } from './lib/host/analysis-jobs.js'
import { createLibrary, resolveDshHome } from './lib/host/library.js'
import { CHARACTER_SEARCH_VERSION } from './lib/host/session-binding.js'
import { AppError } from './lib/host/util.js'

export const inject = ['webServer', 'tools', 'skills']

export const API_BASE = '/api/epub-character-search'
const MAX_JSON_BYTES = 1024 * 1024
const MAX_EPUB_BYTES = 300 * 1024 * 1024
const REQUIRED_HEADER = 'x-dsh-epub-search'

class HttpError extends AppError {}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        reject(new HttpError('PAYLOAD_TOO_LARGE', `请求内容超过大小上限（${Math.ceil(limit / (1024 * 1024))} MB）。`, 413))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!settled) {
        settled = true
        resolve(Buffer.concat(chunks, size))
      }
    })
    req.on('error', (error) => {
      if (!settled) {
        settled = true
        reject(error)
      }
    })
  })
}

async function readJsonBody(req) {
  const declared = Number(req.headers['content-length'] ?? 0)
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) {
    throw new HttpError('PAYLOAD_TOO_LARGE', '请求内容超过大小上限。', 413)
  }
  const raw = await readBody(req, MAX_JSON_BYTES)
  if (raw.length === 0) return {}
  let parsed
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    throw new HttpError('INVALID_JSON', '请求内容不是有效的 JSON。', 400)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError('INVALID_REQUEST', '请求内容必须是一个 JSON 对象。', 400)
  }
  return parsed
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

function errorBody(error) {
  if (error instanceof AppError) {
    const payload = { code: error.code, message: error.message }
    if (error.details !== undefined) payload.details = error.details
    return { status: error.status, payload }
  }
  return { status: 500, payload: { code: 'INTERNAL_ERROR', message: '插件内部处理失败，请稍后重试或查看 DSH 日志。' } }
}

/**
 * Build the HTTP handler over a library. Exported for host-side tests and for
 * the plugin entry below.
 * @param {{ library: any, getLlm: () => any, getDefaultModel: () => any, logger?: any,
 *           analysisJobs?: ReturnType<typeof createAnalysisJobManager> }} options
 */
export function createEpubSearchHandler({ library, getLlm, getDefaultModel, logger, analysisJobs }) {
  const jobs = analysisJobs ?? createAnalysisJobManager({ library, getLlm, getDefaultModel, logger })
  const logUnexpected = (error) => {
    try {
      if (logger && typeof logger.error === 'function') logger.error('[epub-character-search]', error)
      else console.error('[epub-character-search]', error)
    } catch {
      // Logging must never replace the user-facing error response.
    }
  }

  return async function epubSearchHandler(req, res, peer) {
    try {
      if (!peer || peer?.principal?.kind !== 'owner') {
        sendJson(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: '只有本机 DSH 所有者可以使用这个本地书库页面。' } })
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST')
        sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: '仅支持 POST 请求。' } })
        return
      }
      if (req.headers[REQUIRED_HEADER] !== '1') {
        sendJson(res, 400, { ok: false, error: { code: 'BAD_CLIENT_HEADER', message: '缺少插件请求标识。' } })
        return
      }
      const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
      if (!pathname.startsWith(`${API_BASE}/`)) {
        sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: '未知的书库操作。' } })
        return
      }
      const action = pathname.slice(API_BASE.length + 1)

      if (action === 'import') {
        const declared = Number(req.headers['content-length'] ?? 0)
        if (Number.isFinite(declared) && declared > MAX_EPUB_BYTES) {
          throw new HttpError('IMPORT_TOO_LARGE', 'EPUB 文件超过 300 MB 上限。', 413)
        }
        const bytes = await readBody(req, MAX_EPUB_BYTES)
        let filename = 'book.epub'
        const rawName = req.headers['x-epub-filename']
        if (typeof rawName === 'string' && rawName) {
          try {
            filename = decodeURIComponent(rawName)
          } catch {
            filename = rawName
          }
        }
        const result = await library.importEpub(bytes, filename)
        sendJson(res, 200, { ok: true, ...result })
        return
      }

      const body = await readJsonBody(req)
      switch (action) {
        case 'state': {
          sendJson(res, 200, { ok: true, ...(await library.getState()) })
          return
        }
        case 'settings': {
          sendJson(res, 200, { ok: true, ...(await library.setRoot(body.libraryRoot)) })
          return
        }
        case 'book': {
          sendJson(res, 200, { ok: true, ...(await library.getBook(body.bookId)) })
          return
        }
        case 'chapter': {
          sendJson(res, 200, { ok: true, ...(await library.getChapter(body.bookId, body.chapterIndex)) })
          return
        }
        case 'search': {
          sendJson(res, 200, { ok: true, ...(await library.search(body.bookId, body.query)) })
          return
        }
        case 'locate': {
          sendJson(res, 200, {
            ok: true,
            ...(await library.locate(body.bookId, body.query, {
              limit: body.limit,
              radius: body.radius,
              expandAliases: Boolean(body.expandAliases),
            })),
          })
          return
        }
        case 'context': {
          sendJson(res, 200, { ok: true, readingContext: await library.getReadingContext() })
          return
        }
        case 'context-set-book': {
          sendJson(res, 200, { ok: true, readingContext: await library.setActiveBook(body.book) })
          return
        }
        case 'context-set-progress': {
          sendJson(res, 200, { ok: true, readingContext: await library.setReadingProgress(body.chapter) })
          return
        }
        case 'context-clear-progress': {
          sendJson(res, 200, { ok: true, readingContext: await library.clearReadingProgress() })
          return
        }
        case 'rebuild': {
          sendJson(res, 200, { ok: true, ...(await library.rebuildIndex(body.bookId)) })
          return
        }
        case 'profiles': {
          sendJson(res, 200, { ok: true, ...(await library.listProfiles(body.bookId)) })
          return
        }
        case 'book-groups-save': {
          // Display categories live in the plugin data directory, separate
          // from the library root. No book folder is moved or rewritten.
          sendJson(res, 200, {
            ok: true,
            bookGroups: await library.saveBookGroups({ groups: body.groups, viewMode: body.viewMode }),
          })
          return
        }
        case 'analyze': {
          // The job is owned by the host, not by this response. Closing the
          // page or connection no longer aborts the model stream.
          const job = await jobs.start({ bookId: body.bookId, query: body.query, profileId: body.profileId })
          sendJson(res, 200, { ok: true, job })
          return
        }
        case 'analysis-status': {
          sendJson(res, 200, {
            ok: true,
            jobs: jobs.list({ bookId: typeof body.bookId === 'string' ? body.bookId : undefined }),
          })
          return
        }
        default: {
          sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: '未知的书库操作。' } })
        }
      }
    } catch (error) {
      const { status, payload } = errorBody(error)
      if (status >= 500 && !(error instanceof AppError)) logUnexpected(error)
      if (!(error instanceof AppError) && error?.code === 'ENOENT') {
        sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: '请求的本地文件不存在，可能已被移动。' } })
        return
      }
      sendJson(res, status, { ok: false, error: payload })
    }
  }
}

/** Cordis Host entry. */
export function apply(ctx, config = {}) {
  const dataDir = typeof config?.dataDir === 'string' && config.dataDir.trim()
    ? path.resolve(config.dataDir)
    : path.join(resolveDshHome(), 'epub-character-search')
  const sessionBindingsFile = typeof config?.sessionBindingsFile === 'string' && config.sessionBindingsFile.trim()
    ? path.resolve(config.sessionBindingsFile)
    : undefined
  const library = createLibrary({
    dataDir,
    ...(sessionBindingsFile ? { sessionBindingsFile } : {}),
    pluginVersion: CHARACTER_SEARCH_VERSION,
  })
  // The marker is additive and safe to refresh on every load. Failure to write
  // it only means 世界之声 keeps its 查书原文 switch disabled.
  Promise.resolve()
    .then(() => library.publishCapabilities())
    .catch((error) => {
      try {
        ctx.logger?.warn?.('[epub-character-search] failed to publish capabilities', error)
      } catch {
        // Capability discovery is optional; never break the plugin entry.
      }
    })
  const getLlm = () => ctx.get('llm')
  const getDefaultModel = () => ctx.get('agentDefaultModel')
  const analysisJobs = createAnalysisJobManager({ library, getLlm, getDefaultModel, logger: ctx.logger })
  const handler = createEpubSearchHandler({
    library,
    getLlm,
    getDefaultModel,
    logger: ctx.logger,
    analysisJobs,
  })
  ctx.effect(
    () => {
      const disposeRoute = ctx.webServer.register({ kind: 'prefix', path: API_BASE, auth: 'required', handler })
      return () => {
        try {
          if (typeof disposeRoute === 'function') disposeRoute()
        } finally {
          analysisJobs.dispose()
          // The capability marker only means "available right now". Drop ours
          // on unload so a disabled or downgraded plugin is never advertised
          // to 世界之声 by a leftover file.
          Promise.resolve()
            .then(() => library.unpublishCapabilities())
            .catch(() => {})
        }
      }
    },
    'epub-character-search: HTTP routes',
  )
  registerAgentIntegration(ctx, { library })
}
