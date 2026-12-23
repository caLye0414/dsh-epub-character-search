/**
 * Module B: pure character-budget planning and opaque continuation cursors for
 * chat context reading.
 *
 * The whole book is treated as one flat string: chapter texts concatenated in
 * directory order without separators. `starts[i]` is the global UTF-16 offset
 * of the first character of directory unit i, `lengths[i]` is that unit's
 * original UTF-16 length, and `starts[i + 1] === starts[i] + lengths[i]`.
 * Every range in this module is zero-based and half-open: [startAbs, endAbs).
 *
 * The functions here never read files, touch a library or call a model. They
 * only decide which global character ranges should be returned; the caller
 * loads the actual chapter text for those ranges.
 */
import { AppError } from './util.js'

const DEFAULT_BEFORE_CHARS = 1600
const DEFAULT_AFTER_CHARS = 2400
const DEFAULT_CHAPTERS_BEFORE = 0
const DEFAULT_CHAPTERS_AFTER = 0
const DEFAULT_MAX_CHARS = 12000
const MIN_MAX_CHARS = 256
const MAX_MAX_CHARS = 60000
const MAX_SIDE_CHARS = 20000
const MAX_NEIGHBOR_UNITS = 12
const CURSOR_VERSION = 1
const CURSOR_MAX_LENGTH = 4096
/** Defensive upper bounds for integers carried inside a cursor token. */
const MAX_CURSOR_CHAPTER_COUNT = 1_000_000
const MAX_CURSOR_TOTAL_CHARS = 1_000_000_000
const MAX_CURSOR_BOOK_ID_LENGTH = 200

/**
 * Limits and defaults for every tunable used by the planner, exported so tool
 * input schemas and render text can stay aligned with the implementation.
 *
 * `beforeChars` / `afterChars`: integer characters on each side of an anchor.
 * `chaptersBefore` / `chaptersAfter`: integer neighbouring directory units.
 * `maxChars`: integer character budget for one returned window.
 * `cursor`: opaque token version and maximum token length in characters.
 */
export const CONTEXT_LIMITS = Object.freeze({
  beforeChars: Object.freeze({ min: 0, max: MAX_SIDE_CHARS, default: DEFAULT_BEFORE_CHARS }),
  afterChars: Object.freeze({ min: 0, max: MAX_SIDE_CHARS, default: DEFAULT_AFTER_CHARS }),
  chaptersBefore: Object.freeze({ min: 0, max: MAX_NEIGHBOR_UNITS, default: DEFAULT_CHAPTERS_BEFORE }),
  chaptersAfter: Object.freeze({ min: 0, max: MAX_NEIGHBOR_UNITS, default: DEFAULT_CHAPTERS_AFTER }),
  maxChars: Object.freeze({ min: MIN_MAX_CHARS, max: MAX_MAX_CHARS, default: DEFAULT_MAX_CHARS }),
  cursor: Object.freeze({ version: CURSOR_VERSION, maxLength: CURSOR_MAX_LENGTH }),
})

/** True for finite JSON-style integers that are safe to add and compare. */
function isInteger(value) {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

/** Short, safe description of a rejected value for error messages. */
function describeValue(value) {
  if (typeof value === 'string') {
    const shown = value.length > 40 ? `${value.slice(0, 40)}…` : value
    return JSON.stringify(shown)
  }
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN'
  if (value === undefined) return 'undefined'
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'object') return 'object'
  return `${typeof value} ${String(value)}`
}

/** Error for malformed planner arguments (not a progress or cursor problem). */
function argumentError(message, details) {
  return new AppError('CONTEXT_ARGUMENT_INVALID', message, 400, details)
}

/** Error for any unusable cursor: bad input object, bad token or bad position. */
function cursorError(reason, details) {
  return new AppError(
    'CURSOR_INVALID',
    `续读游标无效：${reason}。请重新调用读取工具生成新的续读游标。`,
    400,
    details,
  )
}

/**
 * Validate one integer option. `undefined` falls back to `fallback`; when no
 * fallback is supplied the option is required. Non-numbers, fractions, NaN and
 * out-of-range values are rejected rather than silently clamped.
 */
function readInteger(name, value, min, max, fallback) {
  if (value === undefined) {
    if (fallback === undefined) throw argumentError(`${name} 为必填整数。`)
    return fallback
  }
  if (!isInteger(value)) {
    throw argumentError(`${name} 必须是整数（收到 ${describeValue(value)}）。`)
  }
  if (value < min || value > max) {
    throw argumentError(`${name} 必须在 ${min}–${max} 之间（收到 ${value}）。`)
  }
  return value
}

function isPlainRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Validate the flat-string layout: `lengths[i]` is a non-negative integer
 * UTF-16 length, `starts[i]` is the cumulative offset of unit i, starting at
 * 0 with no gaps or overlaps (chapters are concatenated without separators).
 * Returns the total character count of the book.
 */
function assertLayout(lengths, starts) {
  if (!Array.isArray(lengths) || !Array.isArray(starts)) {
    throw argumentError('lengths 与 starts 必须是数组。')
  }
  if (lengths.length === 0) {
    throw argumentError('书本章节数据为空，无法规划阅读窗口。')
  }
  if (starts.length !== lengths.length) {
    throw argumentError(`lengths 与 starts 长度必须一致（收到 ${lengths.length} 与 ${starts.length}）。`)
  }
  let offset = 0
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i]
    if (!isInteger(length) || length < 0) {
      throw argumentError(`lengths[${i}] 必须是非负整数（收到 ${describeValue(length)}）。`)
    }
    if (!isInteger(starts[i]) || starts[i] !== offset) {
      throw argumentError(
        `starts[${i}] 必须等于前面各目录单元长度之和 ${offset}（收到 ${describeValue(starts[i])}）：全书按目录顺序无分隔拼接，starts 与 lengths 必须一致。`,
      )
    }
    offset += length
    if (!Number.isSafeInteger(offset)) {
      throw argumentError('书本章节总字数超出可安全表示的整数范围。')
    }
  }
  return offset
}

/**
 * Plan the reading window around an anchor inside one primary directory unit.
 *
 * Neighbourhood:
 *   requested = [chapterIndex - chaptersBefore, chapterIndex + chaptersAfter]
 *   allowed   = [0, maxChapterExclusive - 1]
 *   focus     = requested ∩ allowed, so focusFromIndex..focusToIndex is the
 *               contiguous plan range `[planStart, planEnd)`.
 * The primary unit must be inside the allowed progress range, otherwise
 * `PROGRESS_BLOCKED` is thrown. `clippedByProgress` is true only when the
 * requested units after the primary were cut by the progress ceiling; clamping
 * at the start or end of the book is not a progress limit.
 *
 * Window:
 *   1. Base window = `[max(0, start - beforeChars), min(len, end + afterChars)]`
 *      inside the primary unit (converted to global offsets). If it is longer
 *      than `maxChars`, `CONTEXT_WINDOW_TOO_LARGE` is thrown.
 *   2. With no explicit neighbours (chaptersBefore = chaptersAfter = 0) the
 *      base window is returned as-is; the budget is never silently filled up.
 *      `planStart`/`planEnd` still cover the whole primary unit so a cursor can
 *      continue through it in order.
 *   3. With at least one explicit neighbour, the base window is the core and
 *      the spare budget grows the window on both sides by as equal amounts as
 *      possible (the right side takes an odd extra character). When one side
 *      runs out of room inside the plan, the remainder goes to the other side.
 *      The window stays contiguous, includes the anchor and never exceeds
 *      `maxChars` or `[planStart, planEnd)`.
 *
 * Returned offsets are global UTF-16 character positions, end exclusive.
 * `unreadBeforeChars = windowStart - planStart` and
 * `remainingAfterChars = planEnd - windowEnd`.
 *
 * @param {{
 *   lengths: number[], starts: number[],
 *   chapterIndex: number, start: number, end: number,
 *   beforeChars?: number, afterChars?: number,
 *   chaptersBefore?: number, chaptersAfter?: number,
 *   maxChapterExclusive?: number, maxChars?: number,
 * }} options
 */
export function buildAnchoredPlan(options) {
  if (!isPlainRecord(options)) throw argumentError('buildAnchoredPlan 需要一个参数对象。')
  const { lengths, starts } = options
  assertLayout(lengths, starts)
  const chapterCount = lengths.length

  const chapterIndex = readInteger('chapterIndex', options.chapterIndex, 0, chapterCount - 1)
  const maxChapterExclusive = readInteger('maxChapterExclusive', options.maxChapterExclusive, 0, chapterCount, chapterCount)
  const beforeChars = readInteger('beforeChars', options.beforeChars, 0, MAX_SIDE_CHARS, DEFAULT_BEFORE_CHARS)
  const afterChars = readInteger('afterChars', options.afterChars, 0, MAX_SIDE_CHARS, DEFAULT_AFTER_CHARS)
  const chaptersBefore = readInteger('chaptersBefore', options.chaptersBefore, 0, MAX_NEIGHBOR_UNITS, DEFAULT_CHAPTERS_BEFORE)
  const chaptersAfter = readInteger('chaptersAfter', options.chaptersAfter, 0, MAX_NEIGHBOR_UNITS, DEFAULT_CHAPTERS_AFTER)
  const maxChars = readInteger('maxChars', options.maxChars, MIN_MAX_CHARS, MAX_MAX_CHARS, DEFAULT_MAX_CHARS)
  const chapterLength = lengths[chapterIndex]
  const start = readInteger('start', options.start, 0, chapterLength)
  const end = readInteger('end', options.end, 0, chapterLength)
  if (end < start) {
    throw argumentError(`end 不能小于 start（start=${start}, end=${end}）。`)
  }

  // The primary unit must be inside the reading-progress ceiling. The message
  // never mentions later chapter titles.
  if (chapterIndex >= maxChapterExclusive) {
    throw new AppError(
      'PROGRESS_BLOCKED',
      `阅读进度限制：目录单元 ${chapterIndex + 1} 超出当前可读范围（最多读到目录单元 ${maxChapterExclusive}）。`,
      403,
      { chapterIndex, chapterNumber: chapterIndex + 1, maxChapterExclusive },
    )
  }

  const chapterStartAbs = starts[chapterIndex]
  const baseWindowStart = chapterStartAbs + Math.max(0, start - beforeChars)
  const baseWindowEnd = chapterStartAbs + Math.min(chapterLength, end + afterChars)
  const baseChars = baseWindowEnd - baseWindowStart
  if (baseChars > maxChars) {
    throw new AppError(
      'CONTEXT_WINDOW_TOO_LARGE',
      `锚点基础窗口共 ${baseChars} 字，超过本次 maxChars=${maxChars}。请减小 before/after 字数（beforeChars/afterChars 当前 ${beforeChars}/${afterChars}），或增大 maxChars（允许 ${MIN_MAX_CHARS}–${MAX_MAX_CHARS}，上限 ${MAX_MAX_CHARS}）。`,
      400,
      { baseChars, maxChars, beforeChars, afterChars, minMaxChars: MIN_MAX_CHARS, maxMaxChars: MAX_MAX_CHARS },
    )
  }

  // Neighbourhood = requested units ∩ allowed units. Reading progress only
  // ever moves the upper boundary. Clamping at the natural start or end of the
  // book is not a progress limit, so the flag compares the requested range
  // after the book boundary against the range after the progress boundary.
  const requestedFrom = chapterIndex - chaptersBefore
  const requestedTo = chapterIndex + chaptersAfter
  const naturalFocusTo = Math.min(chapterCount - 1, requestedTo)
  const progressLastIndex = maxChapterExclusive - 1
  const focusFromIndex = Math.max(0, requestedFrom)
  const focusToIndex = Math.min(progressLastIndex, naturalFocusTo)
  const clippedByProgress = focusToIndex < naturalFocusTo
  const planStart = starts[focusFromIndex]
  const planEnd = starts[focusToIndex] + lengths[focusToIndex]

  let windowStart = baseWindowStart
  let windowEnd = baseWindowEnd

  if (chaptersBefore > 0 || chaptersAfter > 0) {
    const extraBudget = maxChars - baseChars
    const leftCapacity = baseWindowStart - planStart
    const rightCapacity = planEnd - baseWindowEnd
    // Split the spare budget as evenly as possible; the right side takes the
    // odd character. Anything a capped side cannot take is offered to the
    // other side.
    const desiredLeft = Math.floor(extraBudget / 2)
    const desiredRight = extraBudget - desiredLeft
    let addLeft = Math.min(desiredLeft, leftCapacity)
    let addRight = Math.min(desiredRight, rightCapacity)
    let leftover = extraBudget - addLeft - addRight
    if (leftover > 0) {
      const moreLeft = Math.min(leftover, leftCapacity - addLeft)
      addLeft += moreLeft
      leftover -= moreLeft
    }
    if (leftover > 0) {
      const moreRight = Math.min(leftover, rightCapacity - addRight)
      addRight += moreRight
      leftover -= moreRight
    }
    windowStart = baseWindowStart - addLeft
    windowEnd = baseWindowEnd + addRight
  }

  return {
    primaryChapterIndex: chapterIndex,
    focusFromIndex,
    focusToIndex,
    planStart,
    planEnd,
    windowStart,
    windowEnd,
    anchorStartAbs: chapterStartAbs + start,
    anchorEndAbs: chapterStartAbs + end,
    clippedByProgress,
    unreadBeforeChars: windowStart - planStart,
    remainingAfterChars: planEnd - windowEnd,
    maxChars,
  }
}

/**
 * Plan a sequential read with no anchor: one directory unit or an inclusive
 * range `fromIndex..toIndex`. Both bounds must lie inside the progress ceiling
 * (`PROGRESS_BLOCKED` otherwise). The window always starts at the first unit
 * and is capped at `maxChars`; `planStart`/`planEnd` cover the whole range so
 * `advancePlan` or a cursor can continue in order. The same shape as an
 * anchored plan is returned, with `anchorStartAbs`/`anchorEndAbs` set to null
 * and `primaryChapterIndex` pointing at the first unit of the range.
 *
 * @param {{
 *   lengths: number[], starts: number[],
 *   fromIndex: number, toIndex: number,
 *   maxChapterExclusive?: number, maxChars?: number,
 * }} options
 */
export function buildLinearPlan(options) {
  if (!isPlainRecord(options)) throw argumentError('buildLinearPlan 需要一个参数对象。')
  const { lengths, starts } = options
  assertLayout(lengths, starts)
  const chapterCount = lengths.length

  const maxChapterExclusive = readInteger('maxChapterExclusive', options.maxChapterExclusive, 0, chapterCount, chapterCount)
  const maxChars = readInteger('maxChars', options.maxChars, MIN_MAX_CHARS, MAX_MAX_CHARS, DEFAULT_MAX_CHARS)
  const fromIndex = readInteger('fromIndex', options.fromIndex, 0, chapterCount - 1)
  const toIndex = readInteger('toIndex', options.toIndex, 0, chapterCount - 1)
  if (fromIndex > toIndex) {
    throw argumentError(`fromIndex 不能大于 toIndex（fromIndex=${fromIndex}, toIndex=${toIndex}）。`)
  }
  if (toIndex >= maxChapterExclusive) {
    throw new AppError(
      'PROGRESS_BLOCKED',
      `阅读进度限制：请求读取目录单元 ${fromIndex + 1}–${toIndex + 1}，超出当前可读范围（最多读到目录单元 ${maxChapterExclusive}）。`,
      403,
      { fromIndex, toIndex, maxChapterExclusive },
    )
  }

  const planStart = starts[fromIndex]
  const planEnd = starts[toIndex] + lengths[toIndex]
  const windowStart = planStart
  const windowEnd = Math.min(planEnd, planStart + maxChars)

  return {
    primaryChapterIndex: fromIndex,
    focusFromIndex: fromIndex,
    focusToIndex: toIndex,
    planStart,
    planEnd,
    windowStart,
    windowEnd,
    anchorStartAbs: null,
    anchorEndAbs: null,
    clippedByProgress: false,
    unreadBeforeChars: 0,
    remainingAfterChars: planEnd - windowEnd,
    maxChars,
  }
}

/**
 * Continue an existing plan from `nextAbs` (normally the previous
 * `windowEnd`) with a possibly different budget. `nextAbs` must be an integer
 * in `(planStart, planEnd]`; `nextAbs === planEnd` is accepted and yields an
 * empty window, which callers treat as "nothing left to continue".
 * The input plan is not mutated. The returned plan keeps the original range
 * and anchor fields, with updated window/unread/remaining values.
 *
 * @param {{planStart: number, planEnd: number, maxChars?: number} & Record<string, unknown>} plan
 * @param {number} nextAbs
 * @param {number} [maxChars] defaults to the plan's own maxChars, else 12000
 */
export function advancePlan(plan, nextAbs, maxChars) {
  if (!isPlainRecord(plan)) throw argumentError('advancePlan 需要有效的 plan 对象。')
  const { planStart, planEnd } = plan
  if (!isInteger(planStart) || planStart < 0) {
    throw argumentError(`plan.planStart 必须是非负整数（收到 ${describeValue(planStart)}）。`)
  }
  if (!isInteger(planEnd) || planEnd < planStart) {
    throw argumentError(`plan.planEnd 必须是整数且不小于 planStart（收到 ${describeValue(planEnd)}）。`)
  }
  let budget = maxChars
  if (budget === undefined) {
    budget = isInteger(plan.maxChars) ? plan.maxChars : DEFAULT_MAX_CHARS
  }
  budget = readInteger('maxChars', budget, MIN_MAX_CHARS, MAX_MAX_CHARS)

  if (!isInteger(nextAbs) || nextAbs <= planStart || nextAbs > planEnd) {
    throw new AppError(
      'CURSOR_INVALID',
      `续读位置无效：nextAbs 必须是位于 (${planStart}, ${planEnd}] 内的整数（收到 ${describeValue(nextAbs)}）。请重新调用读取工具生成新的续读游标。`,
      400,
      { planStart, planEnd, nextAbs: isInteger(nextAbs) ? nextAbs : null },
    )
  }

  const windowStart = nextAbs
  const windowEnd = Math.min(planEnd, nextAbs + budget)
  return {
    ...plan,
    windowStart,
    windowEnd,
    unreadBeforeChars: windowStart - planStart,
    remainingAfterChars: planEnd - windowEnd,
    maxChars: budget,
  }
}

/** Required fields of a cursor, in canonical order. */
const CURSOR_REQUIRED_KEYS = Object.freeze([
  'v', 'bookId', 'chapterCount', 'totalChars', 'planStart', 'planEnd', 'nextAbs',
])
/**
 * Optional plan-context fields a cursor may carry. Passing a plan object
 * (spread) together with the required fields is therefore enough to make a
 * cursor that can rebuild the continued plan. Unknown fields are ignored by
 * `encodeCursor` and rejected by `decodeCursor`.
 */
const CURSOR_OPTIONAL_KEYS = Object.freeze([
  'primaryChapterIndex', 'focusFromIndex', 'focusToIndex',
  'anchorStartAbs', 'anchorEndAbs', 'clippedByProgress', 'maxChars',
])
const CURSOR_KEYS = new Set([...CURSOR_REQUIRED_KEYS, ...CURSOR_OPTIONAL_KEYS])

function hasValue(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key) && object[key] !== undefined
}

/**
 * Validate and normalize a cursor object. Shared by encode and decode so the
 * same strict type/range rules apply in both directions. With `rejectUnknown`
 * every key must be a canonical field (used when reading untrusted tokens);
 * without it, extra keys are simply not copied into the token.
 */
function canonicalCursor(input, { rejectUnknown }) {
  if (!isPlainRecord(input)) throw cursorError('游标必须是普通对象')
  if (rejectUnknown) {
    for (const key of Object.keys(input)) {
      if (!CURSOR_KEYS.has(key)) {
        throw cursorError(`包含不支持的字段 ${describeValue(key)}`)
      }
    }
  }
  for (const key of CURSOR_REQUIRED_KEYS) {
    if (!hasValue(input, key)) throw cursorError(`缺少必需字段 ${key}`)
  }
  const fail = (reason, details) => {
    throw cursorError(reason, details)
  }
  const integerField = (name, value, min, max) => {
    if (!isInteger(value) || value < min || value > max) {
      fail(`${name} 必须是 ${min}–${max} 之间的整数（收到 ${describeValue(value)}）`)
    }
    return value
  }

  if (input.v !== CURSOR_VERSION) fail(`版本 v 必须为 ${CURSOR_VERSION}（收到 ${describeValue(input.v)}）`)
  const bookId = input.bookId
  if (typeof bookId !== 'string' || bookId.trim().length === 0
    || bookId.length > MAX_CURSOR_BOOK_ID_LENGTH || /[\u0000-\u001f\u007f]/.test(bookId)) {
    fail(`bookId 必须是 1–${MAX_CURSOR_BOOK_ID_LENGTH} 个字符、非空白且不含控制字符的字符串`)
  }
  const chapterCount = integerField('chapterCount', input.chapterCount, 1, MAX_CURSOR_CHAPTER_COUNT)
  const totalChars = integerField('totalChars', input.totalChars, 0, MAX_CURSOR_TOTAL_CHARS)
  const planStart = integerField('planStart', input.planStart, 0, totalChars)
  const planEnd = integerField('planEnd', input.planEnd, 0, totalChars)
  if (planEnd <= planStart) fail(`planEnd 必须大于 planStart（收到 planStart=${planStart}, planEnd=${planEnd}）`)
  const nextAbs = integerField('nextAbs', input.nextAbs, 0, totalChars)
  if (nextAbs <= planStart || nextAbs > planEnd) {
    fail(`nextAbs 必须位于 (${planStart}, ${planEnd}] 内（收到 ${nextAbs}）`)
  }

  const canonical = { v: CURSOR_VERSION, bookId, chapterCount, totalChars, planStart, planEnd, nextAbs }

  let primaryChapterIndex = null
  let focusFromIndex = null
  let focusToIndex = null
  if (hasValue(input, 'primaryChapterIndex')) {
    primaryChapterIndex = integerField('primaryChapterIndex', input.primaryChapterIndex, 0, chapterCount - 1)
  }
  if (hasValue(input, 'focusFromIndex')) {
    focusFromIndex = integerField('focusFromIndex', input.focusFromIndex, 0, chapterCount - 1)
  }
  if (hasValue(input, 'focusToIndex')) {
    focusToIndex = integerField('focusToIndex', input.focusToIndex, 0, chapterCount - 1)
  }
  if (focusFromIndex !== null && focusToIndex !== null && focusFromIndex > focusToIndex) {
    fail(`focusFromIndex 不能大于 focusToIndex（收到 ${focusFromIndex} > ${focusToIndex}）`)
  }
  if (primaryChapterIndex !== null) {
    if (focusFromIndex !== null && primaryChapterIndex < focusFromIndex) {
      fail(`primaryChapterIndex 必须位于 focusFromIndex–focusToIndex 之内（收到 ${primaryChapterIndex} 不在 ${focusFromIndex}–${focusToIndex ?? chapterCount - 1}）`)
    }
    if (focusToIndex !== null && primaryChapterIndex > focusToIndex) {
      fail(`primaryChapterIndex 必须位于 focusFromIndex–focusToIndex 之内（收到 ${primaryChapterIndex} 不在 ${focusFromIndex ?? 0}–${focusToIndex}）`)
    }
  }
  if (primaryChapterIndex !== null) canonical.primaryChapterIndex = primaryChapterIndex
  if (focusFromIndex !== null) canonical.focusFromIndex = focusFromIndex
  if (focusToIndex !== null) canonical.focusToIndex = focusToIndex

  if (hasValue(input, 'anchorStartAbs') !== hasValue(input, 'anchorEndAbs')) {
    fail('anchorStartAbs 与 anchorEndAbs 必须同时提供')
  }
  if (hasValue(input, 'anchorStartAbs')) {
    const rawStart = input.anchorStartAbs
    const rawEnd = input.anchorEndAbs
    let anchorStartAbs = null
    let anchorEndAbs = null
    if (rawStart === null || rawEnd === null) {
      if (rawStart !== null || rawEnd !== null) {
        fail('anchorStartAbs 与 anchorEndAbs 必须同时为 null 或同时为整数')
      }
    } else {
      anchorStartAbs = integerField('anchorStartAbs', rawStart, planStart, planEnd)
      anchorEndAbs = integerField('anchorEndAbs', rawEnd, planStart, planEnd)
      if (anchorStartAbs > anchorEndAbs) {
        fail(`anchorStartAbs 不能大于 anchorEndAbs（收到 ${anchorStartAbs} > ${anchorEndAbs}）`)
      }
    }
    canonical.anchorStartAbs = anchorStartAbs
    canonical.anchorEndAbs = anchorEndAbs
  }

  if (hasValue(input, 'clippedByProgress')) {
    if (typeof input.clippedByProgress !== 'boolean') fail('clippedByProgress 必须是布尔值')
    canonical.clippedByProgress = input.clippedByProgress
  }
  if (hasValue(input, 'maxChars')) {
    canonical.maxChars = integerField('maxChars', input.maxChars, MIN_MAX_CHARS, MAX_MAX_CHARS)
  }
  return canonical
}

/**
 * Encode a cursor object as an unpadded base64url token (JSON inside).
 *
 * Required fields: `{ v: 1, bookId, chapterCount, totalChars, planStart,
 * planEnd, nextAbs }` with `0 <= planStart < nextAbs <= planEnd <= totalChars`.
 * Optional plan fields: `primaryChapterIndex`, `focusFromIndex`,
 * `focusToIndex`, `anchorStartAbs`, `anchorEndAbs`, `clippedByProgress`,
 * `maxChars`; other keys are ignored. Invalid input throws
 * `AppError('CURSOR_INVALID', ...)`. Tokens longer than 4096 characters are
 * rejected.
 *
 * @param {Record<string, unknown>} cursor
 * @returns {string}
 */
export function encodeCursor(cursor) {
  const canonical = canonicalCursor(cursor, { rejectUnknown: false })
  const token = Buffer.from(JSON.stringify(canonical), 'utf8').toString('base64url')
  if (token.length > CURSOR_MAX_LENGTH) {
    throw cursorError(`编码后长度 ${token.length} 超过上限 ${CURSOR_MAX_LENGTH} 字符`)
  }
  return token
}

/**
 * Decode and strictly validate a cursor token produced by `encodeCursor`.
 * Leading/trailing whitespace is tolerated; the token itself must be
 * canonical unpadded base64url of UTF-8 JSON (≤ 4096 characters), an object
 * with only canonical cursor fields and values in range. Any malformed,
 * truncated, oversized or tampered token throws `AppError('CURSOR_INVALID',
 * ...)`. Callers still verify `bookId`, chapter count, total characters and
 * that the cursor's range is allowed by the current book and reading progress.
 *
 * @param {string} token
 * @returns {Record<string, unknown>} canonical cursor object
 */
export function decodeCursor(token) {
  if (typeof token !== 'string') throw cursorError(`cursor 必须是字符串（收到 ${describeValue(token)}）`)
  const trimmed = token.trim()
  if (trimmed.length === 0) throw cursorError('cursor 为空')
  if (trimmed.length > CURSOR_MAX_LENGTH) {
    throw cursorError(`长度 ${trimmed.length} 超过上限 ${CURSOR_MAX_LENGTH} 字符`)
  }
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    throw cursorError('不是未填充的 base64url 编码（含非法字符或填充符）')
  }
  const bytes = Buffer.from(trimmed, 'base64url')
  if (bytes.length === 0 || bytes.toString('base64url') !== trimmed) {
    throw cursorError('base64url 编码不完整或已损坏')
  }
  let jsonText
  try {
    jsonText = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw cursorError('内容不是有效的 UTF-8 文本')
  }
  let parsed
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw cursorError('内容不是有效的 JSON')
  }
  return canonicalCursor(parsed, { rejectUnknown: true })
}
