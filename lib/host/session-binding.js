/**
 * Optional bridge to 世界之声 (dsh-epub-world).
 *
 * 世界之声 owns the per-session "查书原文" switch and publishes it as a small
 * JSON binding file under its own data directory:
 *
 *   { schema: 1, sessions: { "<sessionId>": { worldId, bookId, allowAhead } } }
 *
 * Each entry fixes the original-text book for one chat session and states
 * whether the user allowed reading beyond saved progress. This plugin only
 * reads that file; ordinary chats without an entry keep their existing active
 * book and progress behavior. The capability marker written here lets 世界之声
 * detect, without importing this package, that the installed version supports
 * session bindings and per-book progress.
 */
import { promises as fs } from 'node:fs'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { atomicWriteJson, isSafeBookId, readJsonFile } from './util.js'

export const SESSION_BINDINGS_SCHEMA = 1
export const CAPABILITIES_SCHEMA = 1
export const CAPABILITIES_PLUGIN = 'dsh-epub-character-search'
export const CHARACTER_SEARCH_VERSION = '1.5.0-1'
export const WORLD_OWNER_PLUGIN = 'dsh-epub-world'
export const WORLD_OWNER_SCHEMA = 1
export const WORLD_OWNER_FILE = 'owner.json'

/** Directory layout shared by the two independently installed plugins. */
export function defaultSessionBindingsFile(dataDir) {
  return path.join(path.dirname(path.resolve(dataDir)), 'epub-world', 'session-bindings.json')
}

export function normalizeSessionId(sessionId) {
  return typeof sessionId === 'string' ? sessionId.trim().slice(0, 200) : ''
}

/**
 * Read every well-formed session binding. A missing, damaged or future-schema
 * file behaves like "no bindings": tools then fall back to the ordinary
 * chat reading memory instead of guessing a book.
 * @param {string} file
 * @returns {Promise<Record<string, {bookId:string, allowAhead:boolean, worldId:string|null}>>}
 */
export async function readSessionBindingsFile(file) {
  let data
  try {
    data = await readJsonFile(file, { missingOk: true })
  } catch {
    return {}
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || data.schema !== SESSION_BINDINGS_SCHEMA
    || !data.sessions || typeof data.sessions !== 'object' || Array.isArray(data.sessions)) {
    return {}
  }
  const sessions = {}
  for (const [rawId, raw] of Object.entries(data.sessions)) {
    const sessionId = normalizeSessionId(rawId)
    if (!sessionId || !raw || typeof raw !== 'object' || Array.isArray(raw)) continue
    if (!isSafeBookId(raw.bookId) || typeof raw.allowAhead !== 'boolean') continue
    sessions[sessionId] = {
      bookId: raw.bookId,
      allowAhead: raw.allowAhead,
      worldId: typeof raw.worldId === 'string' && raw.worldId.trim() ? raw.worldId.trim() : null,
    }
  }
  return sessions
}

/**
 * Resolve the binding for one chat session, or null for an ordinary chat.
 *
 * A binding is honoured only while 世界之声 is loaded in this same host
 * process. 世界之声 writes `owner.json` beside `session-bindings.json` on
 * startup and removes it on unload; the pid check also rejects a marker left
 * behind by a previous DSH process. A missing/stale owner therefore never
 * leaves a session silently pinned to a book after the world plugin is
 * disabled, uninstalled or downgraded.
 */
export async function readSessionBinding(file, sessionId) {
  const id = normalizeSessionId(sessionId)
  if (!id) return null
  let owner
  try {
    owner = await readJsonFile(path.join(path.dirname(file), WORLD_OWNER_FILE), { missingOk: true })
  } catch {
    return null
  }
  if (!owner || typeof owner !== 'object' || Array.isArray(owner)
    || owner.schema !== WORLD_OWNER_SCHEMA
    || owner.plugin !== WORLD_OWNER_PLUGIN
    || owner.pid !== process.pid
    || typeof owner.instanceId !== 'string' || !owner.instanceId) {
    return null
  }
  return (await readSessionBindingsFile(file))[id] || null
}

/** Advertise additive capabilities for 世界之声's read-only feature probe. */
export async function writePluginCapabilities(file, {
  version = '',
  now = new Date(),
  pid = process.pid,
  instanceId = randomUUID(),
  sessionBindingsFile = '',
} = {}) {
  await atomicWriteJson(file, {
    schema: CAPABILITIES_SCHEMA,
    plugin: CAPABILITIES_PLUGIN,
    version: typeof version === 'string' ? version : '',
    // Distinguishes two loads of the same plugin version in one process, so an
    // older instance's unload can never delete its successor's marker.
    instanceId: typeof instanceId === 'string' ? instanceId : '',
    // The exact file this plugin reads for session bindings; 世界之声 compares
    // it with its own binding path and refuses to offer the switch on mismatch.
    sessionBindingsFile: typeof sessionBindingsFile === 'string' ? sessionBindingsFile : '',
    // Both host plugins run in the same DSH host process. A marker left behind
    // by a previous process (for example after downgrading to an older version
    // that does not publish markers) is therefore recognised as stale.
    pid,
    features: {
      sessionBookBinding: true,
      perBookProgress: true,
    },
    updatedAt: now.toISOString(),
  })
}

/**
 * Remove this plugin instance's marker while unloading. The marker is only
 * removed when it still belongs to this plugin, process and version, so a
 * successor that already published its own marker is left untouched.
 */
export async function removePluginCapabilities(file, {
  version = '',
  pid = process.pid,
  instanceId = '',
} = {}) {
  try {
    const data = await readJsonFile(file, { missingOk: true })
    if (!data || typeof data !== 'object' || data.plugin !== CAPABILITIES_PLUGIN || data.pid !== pid) return false
    if (version && data.version !== version) return false
    if (instanceId && data.instanceId !== instanceId) return false
    await fs.unlink(file)
    return true
  } catch {
    return false
  }
}
