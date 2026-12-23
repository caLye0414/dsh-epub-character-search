import { createHash, randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Error with a stable code the HTTP layer can return to the page. */
export class AppError extends Error {
  constructor(code, message, status = 400, details) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
    this.details = details
  }
}

/** Characters kept in the searchable form: Unicode letters and numbers. */
const KEPT = /^[\p{L}\p{N}]$/u

/**
 * Build the searchable form of a string together with a map back to the
 * original UTF-16 offsets. NFKC folds compatibility forms, lowercase folds
 * case, and punctuation / whitespace are removed so "哈利·波特", "哈利波特"
 * and "哈利 波特" all meet the same index terms.
 * @param {string} input
 * @returns {{ text: string, starts: number[], ends: number[] }}
 */
export function buildNormalized(input) {
  const source = String(input ?? '')
  let text = ''
  const starts = []
  const ends = []
  for (let i = 0; i < source.length;) {
    const codePoint = source.codePointAt(i)
    const original = String.fromCodePoint(codePoint)
    const width = original.length
    const normalized = original.normalize('NFKC').toLowerCase()
    for (const ch of normalized) {
      if (!KEPT.test(ch)) continue
      for (let k = 0; k < ch.length; k += 1) {
        text += ch[k]
        starts.push(i)
        ends.push(i + width)
      }
    }
    i += width
  }
  return { text, starts, ends }
}

/**
 * Searchable form only, for queries and profile matching.
 * @param {string} input
 * @returns {string}
 */
export function normalizeText(input) {
  return buildNormalized(input).text
}

/** SHA-256 hex digest. */
export function sha256(data) {
  return createHash('sha256').update(data).digest('hex')
}

/** Random token for staging names. */
export function randomToken(bytes = 8) {
  return randomBytes(bytes).toString('hex')
}

/** Clamp a numeric value into an inclusive range. */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/** Expand a leading ~ to the current user's home directory. */
export function expandHome(input) {
  const value = String(input ?? '').trim()
  if (value === '~') return os.homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2))
  return value
}

/** Whether a value is a plain non-empty string. */
export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

/** Trim a string and bound its length without throwing. */
export function cleanString(value, maxLength = 4000) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
}

/** Safe display name for an uploaded file (never used as a path). */
export function safeDisplayName(input) {
  const raw = String(input ?? '').replace(/\\/g, '/')
  const base = raw.split('/').filter(Boolean).pop() ?? ''
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  return Array.from(clean || 'book.epub').slice(0, 180).join('')
}

/** Folder segment derived from the book title plus the content hash prefix. */
export function bookFolderName(title, hash) {
  let slug = String(title ?? '')
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-]+|[.\-]+$/g, '')
  slug = Array.from(slug).slice(0, 40).join('') || 'book'
  return `${slug}-${hash.slice(0, 8)}`
}

/** Validate a runtime book folder id. */
export function isSafeBookId(value) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= 180
    && value !== '.'
    && value !== '..'
    && !value.startsWith('.')
    && !value.includes('/')
    && !value.includes('\\')
    && !value.includes('\u0000')
}

/** Validate a profile file id. */
export function isSafeProfileId(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{1,80}$/.test(value)
}

/** Whether a path exists. */
export async function pathExists(target) {
  try {
    await fs.access(target)
    return true
  } catch {
    return false
  }
}

/** Recursively create a directory. */
export async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true })
}

/** Read JSON from a file, returning undefined on a missing path. */
export async function readJsonFile(file, { missingOk = false } = {}) {
  let raw
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (error) {
    if (missingOk && error && error.code === 'ENOENT') return undefined
    throw error
  }
  return JSON.parse(raw)
}

/**
 * Write a file through a unique sibling temporary file and rename, so readers
 * see either the old complete file or the new complete file.
 * @param {string} file
 * @param {string|Uint8Array} data
 */
export async function atomicWriteFile(file, data) {
  await ensureDir(path.dirname(file))
  const temp = `${file}.tmp-${process.pid}-${randomToken(6)}`
  try {
    await fs.writeFile(temp, data)
    await fs.rename(temp, file)
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {})
    throw error
  }
}

/** Atomically write JSON with stable indentation. */
export async function atomicWriteJson(file, value) {
  await atomicWriteFile(file, `${JSON.stringify(value, null, 2)}\n`)
}

/** Encode non-negative offsets as little-endian int32 base64. */
export function packOffsets(values) {
  const buffer = Buffer.allocUnsafe(values.length * 4)
  for (let i = 0; i < values.length; i += 1) buffer.writeInt32LE(values[i] | 0, i * 4)
  return buffer.toString('base64')
}

/** Decode little-endian int32 base64 offsets. */
export function unpackOffsets(base64) {
  if (typeof base64 !== 'string') throw new Error('offset map is not a string')
  const buffer = Buffer.from(base64, 'base64')
  if (buffer.length % 4 !== 0) throw new Error('offset map is malformed')
  const count = buffer.length / 4
  const values = new Array(count)
  for (let i = 0; i < count; i += 1) values[i] = buffer.readInt32LE(i * 4)
  return values
}

/** Collapse HTML-ish whitespace for compact previews. */
export function collapseWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ')
}

/** Decode UTF-8 text from an uploaded buffer. */
export function utf8(input) {
  return new TextDecoder('utf-8', { fatal: false }).decode(input)
}
