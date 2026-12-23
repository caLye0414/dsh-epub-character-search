// Module B smoke: pure character-budget planning and opaque continuation cursors.
// No filesystem, library or model access is needed for these checks.
import assert from 'node:assert/strict'
import {
  CONTEXT_LIMITS, advancePlan, buildAnchoredPlan, buildLinearPlan, decodeCursor, encodeCursor,
} from '../lib/host/context-window.js'
import { AppError } from '../lib/host/util.js'

let checks = 0

function ok(value, message) {
  checks += 1
  assert.ok(value, message)
}

function eq(actual, expected, message) {
  checks += 1
  assert.deepEqual(actual, expected, message)
}

/** Build a contiguous flat-book layout from chapter lengths. */
function layoutOf(lengths) {
  const starts = []
  let offset = 0
  for (const length of lengths) {
    starts.push(offset)
    offset += length
  }
  return { lengths: [...lengths], starts, totalChars: offset }
}

function expectAppError(fn, code, label, status) {
  checks += 1
  let caught = null
  try {
    fn()
  } catch (error) {
    caught = error
  }
  assert.ok(caught instanceof AppError, `${label}: expected AppError, got ${caught}`)
  assert.equal(caught.code, code, `${label}: error code`)
  if (status !== undefined) assert.equal(caught.status, status, `${label}: error status`)
  return caught
}

function expectArg(label, fn) {
  return expectAppError(fn, 'CONTEXT_ARGUMENT_INVALID', label, 400)
}

function expectCursor(label, fn) {
  return expectAppError(fn, 'CURSOR_INVALID', label, 400)
}

function assertPlanInvariants(plan, budget, label) {
  checks += 1
  assert.ok(Number.isInteger(plan.planStart) && Number.isInteger(plan.planEnd), `${label}: integer plan bounds`)
  assert.ok(
    plan.planStart <= plan.windowStart && plan.windowStart <= plan.windowEnd && plan.windowEnd <= plan.planEnd,
    `${label}: window stays inside the plan`,
  )
  assert.ok(plan.windowEnd - plan.windowStart <= budget, `${label}: window stays within the budget`)
  assert.equal(plan.unreadBeforeChars, plan.windowStart - plan.planStart, `${label}: unreadBeforeChars`)
  assert.equal(plan.remainingAfterChars, plan.planEnd - plan.windowEnd, `${label}: remainingAfterChars`)
  assert.ok(plan.unreadBeforeChars >= 0 && plan.remainingAfterChars >= 0, `${label}: non-negative unread/remaining`)
  if (plan.anchorStartAbs !== null) {
    assert.ok(
      plan.windowStart <= plan.anchorStartAbs && plan.anchorStartAbs <= plan.anchorEndAbs && plan.anchorEndAbs <= plan.windowEnd,
      `${label}: anchor stays inside the window`,
    )
  }
}

// ---------------------------------------------------------------------------
// 1. Limits exported for tool schemas.
// ---------------------------------------------------------------------------
eq(CONTEXT_LIMITS.beforeChars, { min: 0, max: 20000, default: 1600 })
eq(CONTEXT_LIMITS.afterChars, { min: 0, max: 20000, default: 2400 })
eq(CONTEXT_LIMITS.chaptersBefore, { min: 0, max: 12, default: 0 })
eq(CONTEXT_LIMITS.chaptersAfter, { min: 0, max: 12, default: 0 })
eq(CONTEXT_LIMITS.maxChars, { min: 256, max: 60000, default: 12000 })
eq(CONTEXT_LIMITS.cursor, { version: 1, maxLength: 4096 })
ok(Object.isFrozen(CONTEXT_LIMITS) && Object.isFrozen(CONTEXT_LIMITS.maxChars) && Object.isFrozen(CONTEXT_LIMITS.cursor), 'limits are frozen')

// ---------------------------------------------------------------------------
// 2. Anchored plan without explicit neighbours: base window only, no auto-fill.
// ---------------------------------------------------------------------------
const bookA = layoutOf([100, 200, 300, 400, 500])
eq(bookA.starts, [0, 100, 300, 600, 1000], 'flat layout starts')
const basePlan = buildAnchoredPlan({
  ...bookA, chapterIndex: 2, start: 150, end: 160, beforeChars: 100, afterChars: 120, maxChars: 12000,
})
eq(basePlan, {
  primaryChapterIndex: 2,
  focusFromIndex: 2,
  focusToIndex: 2,
  planStart: 300,
  planEnd: 600,
  windowStart: 350,
  windowEnd: 580,
  anchorStartAbs: 450,
  anchorEndAbs: 460,
  clippedByProgress: false,
  unreadBeforeChars: 50,
  remainingAfterChars: 20,
  maxChars: 12000,
})
assertPlanInvariants(basePlan, 12000, 'base plan')
ok(basePlan.windowEnd - basePlan.windowStart === 230 && basePlan.windowEnd - basePlan.windowStart < 12000, 'no auto-fill without explicit neighbours')
eq(
  buildAnchoredPlan({ ...bookA, chapterIndex: 2, start: 150, end: 160, beforeChars: 100, afterChars: 120, chaptersBefore: 0, chaptersAfter: 0, maxChars: 12000 }),
  basePlan,
  'explicit zero neighbours behave exactly like defaults',
)

// Defaults: beforeChars 1600, afterChars 2400, maxChars 12000.
const bookDefaults = layoutOf([20000, 20000, 20000])
eq(bookDefaults.starts, [0, 20000, 40000])
const defaultsPlan = buildAnchoredPlan({ ...bookDefaults, chapterIndex: 1, start: 5000, end: 5100 })
eq(defaultsPlan, {
  primaryChapterIndex: 1,
  focusFromIndex: 1,
  focusToIndex: 1,
  planStart: 20000,
  planEnd: 40000,
  windowStart: 23400,
  windowEnd: 27500,
  anchorStartAbs: 25000,
  anchorEndAbs: 25100,
  clippedByProgress: false,
  unreadBeforeChars: 3400,
  remainingAfterChars: 12500,
  maxChars: 12000,
})
assertPlanInvariants(defaultsPlan, 12000, 'default options')

// Chapter-boundary clamping and degenerate anchors.
const headPlan = buildAnchoredPlan({ ...bookA, chapterIndex: 0, start: 5, end: 10, beforeChars: 100, afterChars: 100 })
eq(
  [headPlan.windowStart, headPlan.windowEnd, headPlan.anchorStartAbs, headPlan.anchorEndAbs, headPlan.unreadBeforeChars, headPlan.remainingAfterChars],
  [0, 100, 5, 10, 0, 0],
  'window clamped at the start of the book',
)
const tailPlan = buildAnchoredPlan({ ...bookA, chapterIndex: 4, start: 490, end: 500, beforeChars: 100, afterChars: 100 })
eq(
  [tailPlan.planStart, tailPlan.planEnd, tailPlan.windowStart, tailPlan.windowEnd, tailPlan.anchorStartAbs, tailPlan.anchorEndAbs, tailPlan.unreadBeforeChars, tailPlan.remainingAfterChars],
  [1000, 1500, 1390, 1500, 1490, 1500, 390, 0],
  'window clamped at the end of the book',
)
const emptyAnchorPlan = buildAnchoredPlan({ ...bookA, chapterIndex: 2, start: 150, end: 150, beforeChars: 10, afterChars: 10 })
eq([emptyAnchorPlan.windowStart, emptyAnchorPlan.windowEnd, emptyAnchorPlan.anchorStartAbs, emptyAnchorPlan.anchorEndAbs], [440, 460, 450, 450])
ok(emptyAnchorPlan.windowStart <= emptyAnchorPlan.anchorStartAbs && emptyAnchorPlan.anchorEndAbs <= emptyAnchorPlan.windowEnd, 'zero-length anchor included in window')
const tightPlan = buildAnchoredPlan({ ...bookA, chapterIndex: 2, start: 150, end: 160, beforeChars: 0, afterChars: 0 })
eq([tightPlan.windowStart, tightPlan.windowEnd, tightPlan.unreadBeforeChars, tightPlan.remainingAfterChars], [450, 460, 150, 140], 'only the anchor with zero before/after')
const atEnd = buildAnchoredPlan({ ...layoutOf([1000, 1000]), chapterIndex: 0, start: 1000, end: 1000, beforeChars: 100, afterChars: 100 })
eq([atEnd.windowStart, atEnd.windowEnd, atEnd.anchorStartAbs, atEnd.anchorEndAbs], [900, 1000, 1000, 1000], 'anchor at end of a chapter is legal')
const atStart = buildAnchoredPlan({ ...bookA, chapterIndex: 0, start: 0, end: 0, beforeChars: 100, afterChars: 100 })
eq([atStart.windowStart, atStart.windowEnd, atStart.anchorStartAbs, atStart.anchorEndAbs], [0, 100, 0, 0], 'anchor at offset 0 is legal')

// ---------------------------------------------------------------------------
// 3. Anchored plan with neighbours: balanced budget growth, continuity.
// ---------------------------------------------------------------------------
const bookB = layoutOf([1000, 1000, 1000, 1000, 1000])
const balanced = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 550, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 1000,
})
eq(balanced, {
  primaryChapterIndex: 2,
  focusFromIndex: 1,
  focusToIndex: 3,
  planStart: 1000,
  planEnd: 4000,
  windowStart: 2025,
  windowEnd: 3025,
  anchorStartAbs: 2500,
  anchorEndAbs: 2550,
  clippedByProgress: false,
  unreadBeforeChars: 1025,
  remainingAfterChars: 975,
  maxChars: 1000,
})
assertPlanInvariants(balanced, 1000, 'balanced neighbours')
eq({ left: 2400 - balanced.windowStart, right: balanced.windowEnd - 2650 }, { left: 375, right: 375 }, 'spare budget split evenly')
const flatB = bookB.lengths.map((length, index) => String.fromCharCode(65 + index).repeat(length)).join('')
ok(flatB.slice(balanced.anchorStartAbs, balanced.anchorEndAbs) === 'C'.repeat(50), 'anchor offsets map to primary chapter text')
eq([flatB[balanced.windowStart], flatB[balanced.windowEnd - 1]], ['C', 'D'], 'window crosses the unit boundary continuously')
eq(flatB.slice(balanced.windowStart, balanced.windowEnd).length, 1000, 'continuous window length equals budget')

// Odd spare char goes to the right; sides differ by at most one.
const odd = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 550, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 1001,
})
eq([odd.windowStart, odd.windowEnd, odd.unreadBeforeChars, odd.remainingAfterChars], [2025, 3026, 1025, 974])
eq({ left: 2400 - odd.windowStart, right: odd.windowEnd - 2650 }, { left: 375, right: 376 }, 'odd extra character goes right')
assertPlanInvariants(odd, 1001, 'odd budget')

// Left side runs out first: remainder is offered to the right side.
const refillLeft = buildAnchoredPlan({
  ...bookB, chapterIndex: 1, start: 50, end: 60, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 3000,
})
eq(refillLeft, {
  primaryChapterIndex: 1,
  focusFromIndex: 0,
  focusToIndex: 2,
  planStart: 0,
  planEnd: 3000,
  windowStart: 0,
  windowEnd: 3000,
  anchorStartAbs: 1050,
  anchorEndAbs: 1060,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 0,
  maxChars: 3000,
})
assertPlanInvariants(refillLeft, 3000, 'left exhausted')
eq({ left: 1400, right: 3000 - 2160 }, { left: 1400, right: 840 }, 'left capped at book start, right absorbs the rest')

// Right side runs out first: remainder is offered to the left side.
const refillRight = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 950, end: 960, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 3000,
})
eq(refillRight, {
  primaryChapterIndex: 2,
  focusFromIndex: 1,
  focusToIndex: 3,
  planStart: 1000,
  planEnd: 4000,
  windowStart: 1000,
  windowEnd: 4000,
  anchorStartAbs: 2950,
  anchorEndAbs: 2960,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 0,
  maxChars: 3000,
})
assertPlanInvariants(refillRight, 3000, 'right exhausted')
eq({ left: 2850 - 1400, right: 3000 - 2900 }, { left: 1450, right: 100 }, 'right capped at plan end, left absorbs the rest')

// Budget larger than the whole neighbourhood: return the plan, not more.
const overflowPlan = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 510, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 5000,
})
eq(overflowPlan, {
  primaryChapterIndex: 2,
  focusFromIndex: 1,
  focusToIndex: 3,
  planStart: 1000,
  planEnd: 4000,
  windowStart: 1000,
  windowEnd: 4000,
  anchorStartAbs: 2500,
  anchorEndAbs: 2510,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 0,
  maxChars: 5000,
})
assertPlanInvariants(overflowPlan, 5000, 'budget above plan size')

// Base window already exactly equals the budget: nothing to expand.
const exactBase = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 550, beforeChars: 100, afterChars: 150,
  chaptersBefore: 1, chaptersAfter: 1, maxChars: 300,
})
eq([exactBase.windowStart, exactBase.windowEnd, exactBase.unreadBeforeChars, exactBase.remainingAfterChars], [2400, 2700, 1400, 1300])
eq(exactBase.windowEnd - exactBase.windowStart, 300, 'base window equal to maxChars is allowed')
assertPlanInvariants(exactBase, 300, 'exact base budget')

// ---------------------------------------------------------------------------
// 4. Reading-progress truncation of the neighbourhood.
// ---------------------------------------------------------------------------
const truncatedAfter = buildAnchoredPlan({
  ...bookB, chapterIndex: 1, start: 500, end: 510, beforeChars: 100, afterChars: 100,
  chaptersBefore: 3, chaptersAfter: 5, maxChapterExclusive: 3, maxChars: 1000,
})
eq(truncatedAfter, {
  primaryChapterIndex: 1,
  focusFromIndex: 0,
  focusToIndex: 2,
  planStart: 0,
  planEnd: 3000,
  windowStart: 1005,
  windowEnd: 2005,
  anchorStartAbs: 1500,
  anchorEndAbs: 1510,
  clippedByProgress: true,
  unreadBeforeChars: 1005,
  remainingAfterChars: 995,
  maxChars: 1000,
})
assertPlanInvariants(truncatedAfter, 1000, 'progress truncation')

// Primary is the last allowed unit; requested units after it are clipped and
// the budget that cannot go right is spent to the left.
const lastAllowed = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 550, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 2, maxChapterExclusive: 3, maxChars: 1000,
})
eq(lastAllowed, {
  primaryChapterIndex: 2,
  focusFromIndex: 1,
  focusToIndex: 2,
  planStart: 1000,
  planEnd: 3000,
  windowStart: 2000,
  windowEnd: 3000,
  anchorStartAbs: 2500,
  anchorEndAbs: 2550,
  clippedByProgress: true,
  unreadBeforeChars: 1000,
  remainingAfterChars: 0,
  maxChars: 1000,
})
assertPlanInvariants(lastAllowed, 1000, 'last allowed unit')

// Only earlier neighbours requested: progress did not cut anything.
const beforeOnly = buildAnchoredPlan({
  ...bookB, chapterIndex: 1, start: 500, end: 550, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 0, maxChapterExclusive: 5, maxChars: 1000,
})
eq(beforeOnly, {
  primaryChapterIndex: 1,
  focusFromIndex: 0,
  focusToIndex: 1,
  planStart: 0,
  planEnd: 2000,
  windowStart: 1000,
  windowEnd: 2000,
  anchorStartAbs: 1500,
  anchorEndAbs: 1550,
  clippedByProgress: false,
  unreadBeforeChars: 1000,
  remainingAfterChars: 0,
  maxChars: 1000,
})
const beforeOnlyAtProgress = buildAnchoredPlan({
  ...bookB, chapterIndex: 1, start: 500, end: 510, beforeChars: 100, afterChars: 100,
  chaptersBefore: 1, chaptersAfter: 0, maxChapterExclusive: 2, maxChars: 1000,
})
eq([beforeOnlyAtProgress.focusFromIndex, beforeOnlyAtProgress.focusToIndex, beforeOnlyAtProgress.clippedByProgress], [0, 1, false], 'progress set at primary with chaptersAfter=0 is not clipping neighbours')
eq([beforeOnlyAtProgress.windowStart, beforeOnlyAtProgress.windowEnd], [1000, 2000])

// Requesting units before unit 0 is clamped at the book start, not by progress.
const bookStartClamp = buildAnchoredPlan({
  ...bookB, chapterIndex: 0, start: 500, end: 510, beforeChars: 100, afterChars: 100,
  chaptersBefore: 2, chaptersAfter: 0, maxChapterExclusive: 5, maxChars: 1000,
})
eq(bookStartClamp, {
  primaryChapterIndex: 0,
  focusFromIndex: 0,
  focusToIndex: 0,
  planStart: 0,
  planEnd: 1000,
  windowStart: 0,
  windowEnd: 1000,
  anchorStartAbs: 500,
  anchorEndAbs: 510,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 0,
  maxChars: 1000,
})

// Primary beyond the progress ceiling: PROGRESS_BLOCKED, never a hint of later text.
const blockedError = expectAppError(
  () => buildAnchoredPlan({ ...bookB, chapterIndex: 2, start: 0, end: 10, maxChapterExclusive: 2 }),
  'PROGRESS_BLOCKED', 'primary beyond progress', 403,
)
ok(blockedError.message.includes('阅读进度') && blockedError.message.includes('目录单元 3'), 'progress error names the requested unit only')
eq(blockedError.details, { chapterIndex: 2, chapterNumber: 3, maxChapterExclusive: 2 })
expectAppError(() => buildAnchoredPlan({ ...bookB, chapterIndex: 4, start: 0, end: 0, maxChapterExclusive: 1 }), 'PROGRESS_BLOCKED', 'far beyond progress', 403)
expectAppError(() => buildAnchoredPlan({ ...bookB, chapterIndex: 0, start: 0, end: 0, maxChapterExclusive: 0 }), 'PROGRESS_BLOCKED', 'empty progress range', 403)
const boundaryAllowed = buildAnchoredPlan({ ...bookB, chapterIndex: 1, start: 0, end: 10, maxChapterExclusive: 2 })
eq([boundaryAllowed.primaryChapterIndex, boundaryAllowed.focusToIndex, boundaryAllowed.clippedByProgress], [1, 1, false], 'progress ceiling is inclusive')

// ---------------------------------------------------------------------------
// 5. Base window too large: CONTEXT_WINDOW_TOO_LARGE with actionable message.
// ---------------------------------------------------------------------------
const bookC = layoutOf([20000])
const tooLarge = expectAppError(
  () => buildAnchoredPlan({ ...bookC, chapterIndex: 0, start: 5000, end: 5010, beforeChars: 3000, afterChars: 3000, maxChars: 6000 }),
  'CONTEXT_WINDOW_TOO_LARGE', 'base window over budget', 400,
)
ok(/before\/after/.test(tooLarge.message) && /beforeChars\/afterChars/.test(tooLarge.message), 'message suggests reducing before/after chars')
ok(tooLarge.message.includes('maxChars=6000') && tooLarge.message.includes('60000') && tooLarge.message.includes('256'), 'message mentions maxChars and its limits')
eq(tooLarge.details, { baseChars: 6010, maxChars: 6000, beforeChars: 3000, afterChars: 3000, minMaxChars: 256, maxMaxChars: 60000 })

const bookC3 = layoutOf([20000, 20000, 20000])
expectAppError(
  () => buildAnchoredPlan({ ...bookC3, chapterIndex: 1, start: 5000, end: 5010, beforeChars: 3000, afterChars: 3000, chaptersBefore: 1, chaptersAfter: 1, maxChars: 6000 }),
  'CONTEXT_WINDOW_TOO_LARGE', 'too large even with neighbours', 400,
)
const atBudget = buildAnchoredPlan({ ...bookC3, chapterIndex: 1, start: 5000, end: 5010, beforeChars: 3000, afterChars: 2990, maxChars: 6000 })
eq([atBudget.windowStart, atBudget.windowEnd, atBudget.windowEnd - atBudget.windowStart], [22000, 28000, 6000], 'base window exactly at maxChars is accepted')
const atBudgetNeighbours = buildAnchoredPlan({ ...bookC3, chapterIndex: 1, start: 5000, end: 5010, beforeChars: 3000, afterChars: 2990, chaptersBefore: 1, chaptersAfter: 1, maxChars: 6000 })
eq([atBudgetNeighbours.windowStart, atBudgetNeighbours.windowEnd], [22000, 28000], 'no spare budget when base equals maxChars')
assertPlanInvariants(atBudgetNeighbours, 6000, 'exact budget with neighbours')

// Upper and lower bounds of every tunable are accepted.
const bookBig = layoutOf([70000])
const maxed = buildAnchoredPlan({ ...bookBig, chapterIndex: 0, start: 40000, end: 40010, beforeChars: 20000, afterChars: 20000, maxChars: 60000 })
eq([maxed.windowStart, maxed.windowEnd, maxed.anchorStartAbs, maxed.anchorEndAbs], [20000, 60010, 40000, 40010])
assertPlanInvariants(maxed, 60000, 'max limits')
const minBudget = buildAnchoredPlan({ ...bookB, chapterIndex: 0, start: 100, end: 110, beforeChars: 10, afterChars: 10, maxChars: 256 })
eq([minBudget.maxChars, minBudget.windowEnd - minBudget.windowStart], [256, 30], 'maxChars minimum 256 accepted')
const maxNeighbours = buildAnchoredPlan({
  ...bookB, chapterIndex: 4, start: 500, end: 510, beforeChars: 100, afterChars: 100,
  chaptersBefore: 12, chaptersAfter: 12, maxChars: 5000,
})
eq(maxNeighbours, {
  primaryChapterIndex: 4,
  focusFromIndex: 0,
  focusToIndex: 4,
  planStart: 0,
  planEnd: 5000,
  windowStart: 0,
  windowEnd: 5000,
  anchorStartAbs: 4500,
  anchorEndAbs: 4510,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 0,
  maxChars: 5000,
})
const naturalEndClamp = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 510, chaptersBefore: 0, chaptersAfter: 5, maxChapterExclusive: 5, maxChars: 1000,
})
eq([naturalEndClamp.focusToIndex, naturalEndClamp.clippedByProgress], [4, false], 'units past the natural end of the book are not a progress clip')
const progressBeforeNaturalEnd = buildAnchoredPlan({
  ...bookB, chapterIndex: 2, start: 500, end: 510, chaptersBefore: 0, chaptersAfter: 5, maxChapterExclusive: 4, maxChars: 1000,
})
eq([progressBeforeNaturalEnd.focusFromIndex, progressBeforeNaturalEnd.focusToIndex, progressBeforeNaturalEnd.clippedByProgress], [2, 3, true], 'progress cutting units that exist in the book is flagged')
eq([progressBeforeNaturalEnd.windowStart, progressBeforeNaturalEnd.windowEnd, progressBeforeNaturalEnd.remainingAfterChars], [2000, 3000, 1000])

// ---------------------------------------------------------------------------
// 6. Invalid anchored-plan arguments are rejected, never clamped or guessed.
// ---------------------------------------------------------------------------
expectArg('buildAnchoredPlan()', () => buildAnchoredPlan())
expectArg('buildAnchoredPlan(null)', () => buildAnchoredPlan(null))
expectArg('buildAnchoredPlan([])', () => buildAnchoredPlan([]))
expectArg('buildAnchoredPlan("x")', () => buildAnchoredPlan('x'))
const validAnchorInput = { ...bookA, chapterIndex: 2, start: 150, end: 160 }

expectArg('lengths not array', () => buildAnchoredPlan({ ...validAnchorInput, lengths: null }))
expectArg('starts not array', () => buildAnchoredPlan({ ...validAnchorInput, starts: '0,100' }))
expectArg('empty book', () => buildAnchoredPlan({ ...validAnchorInput, lengths: [], starts: [] }))
expectArg('length mismatch', () => buildAnchoredPlan({ ...validAnchorInput, lengths: [100, 200], starts: [0, 100, 300] }))
expectArg('negative length', () => buildAnchoredPlan({ ...validAnchorInput, lengths: [100, -1, 300], starts: [0, 100, 99] }))
expectArg('fractional length', () => buildAnchoredPlan({ ...validAnchorInput, lengths: [100, 200.5, 300], starts: [0, 100, 300.5] }))
expectArg('string length', () => buildAnchoredPlan({ ...validAnchorInput, lengths: [100, '200', 300], starts: [0, 100, 300] }))
expectArg('starts[0] not zero', () => buildAnchoredPlan({ ...validAnchorInput, starts: [1, 101, 301] }))
expectArg('starts gap', () => buildAnchoredPlan({ ...validAnchorInput, starts: [0, 100, 301] }))
expectArg('starts overlap', () => buildAnchoredPlan({ ...validAnchorInput, starts: [0, 100, 299] }))
expectArg('fractional starts', () => buildAnchoredPlan({ ...validAnchorInput, starts: [0, 100, 300.5] }))

for (const [label, value] of [['negative', -1], ['out of range', 5], ['fraction', 1.5], ['string', '2'], ['null', null], ['missing', undefined]]) {
  expectArg(`chapterIndex ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, chapterIndex: value }))
}
for (const [label, value] of [['negative', -1], ['above count', 6], ['fraction', 2.5], ['string', '5'], ['null', null]]) {
  expectArg(`maxChapterExclusive ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, maxChapterExclusive: value }))
}
for (const name of ['beforeChars', 'afterChars']) {
  for (const [label, value] of [['negative', -1], ['above max', 20001], ['fraction', 10.5], ['string', '100'], ['null', null], ['NaN', NaN], ['Infinity', Infinity]]) {
    expectArg(`${name} ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, [name]: value }))
  }
}
for (const name of ['chaptersBefore', 'chaptersAfter']) {
  for (const [label, value] of [['negative', -1], ['above max', 13], ['fraction', 1.5], ['string', '1'], ['null', null]]) {
    expectArg(`${name} ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, [name]: value }))
  }
}
for (const [label, value] of [['below min', 255], ['above max', 60001], ['fraction', 1000.5], ['string', '1000'], ['null', null], ['NaN', NaN], ['Infinity', Infinity]]) {
  expectArg(`maxChars ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, maxChars: value }))
}
for (const [label, value] of [['negative', -1], ['above chapter length', 301], ['fraction', 150.5], ['string', '150'], ['null', null]]) {
  expectArg(`start ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, start: value }))
  expectArg(`end ${label}`, () => buildAnchoredPlan({ ...validAnchorInput, end: value }))
}
expectArg('start missing', () => buildAnchoredPlan({ ...validAnchorInput, start: undefined }))
expectArg('end missing', () => buildAnchoredPlan({ ...validAnchorInput, end: undefined }))
expectArg('end before start', () => buildAnchoredPlan({ ...validAnchorInput, start: 160, end: 150 }))

// ---------------------------------------------------------------------------
// 7. Linear plans: single unit, inclusive range, progress and defaults.
// ---------------------------------------------------------------------------
const bookD = layoutOf([1000, 3000, 800])
eq(bookD.starts, [0, 1000, 4000], 'linear book starts')
const single = buildLinearPlan({ ...bookD, fromIndex: 1, toIndex: 1, maxChars: 1000 })
eq(single, {
  primaryChapterIndex: 1,
  focusFromIndex: 1,
  focusToIndex: 1,
  planStart: 1000,
  planEnd: 4000,
  windowStart: 1000,
  windowEnd: 2000,
  anchorStartAbs: null,
  anchorEndAbs: null,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 2000,
  maxChars: 1000,
})
assertPlanInvariants(single, 1000, 'linear single unit')
const range = buildLinearPlan({ ...bookD, fromIndex: 0, toIndex: 2, maxChars: 3000 })
eq(range, {
  primaryChapterIndex: 0,
  focusFromIndex: 0,
  focusToIndex: 2,
  planStart: 0,
  planEnd: 4800,
  windowStart: 0,
  windowEnd: 3000,
  anchorStartAbs: null,
  anchorEndAbs: null,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 1800,
  maxChars: 3000,
})
assertPlanInvariants(range, 3000, 'linear range')
const rangeWhole = buildLinearPlan({ ...bookD, fromIndex: 1, toIndex: 2, maxChars: 5000 })
eq(
  [rangeWhole.planStart, rangeWhole.planEnd, rangeWhole.windowStart, rangeWhole.windowEnd, rangeWhole.remainingAfterChars, rangeWhole.primaryChapterIndex, rangeWhole.focusFromIndex, rangeWhole.focusToIndex],
  [1000, 4800, 1000, 4800, 0, 1, 1, 2],
  'range plan includes every unit from first to last',
)
const smallBudget = buildLinearPlan({ ...bookD, fromIndex: 2, toIndex: 2, maxChars: 256 })
eq([smallBudget.planStart, smallBudget.planEnd, smallBudget.windowStart, smallBudget.windowEnd, smallBudget.remainingAfterChars], [4000, 4800, 4000, 4256, 544])
const longBook = layoutOf([20000, 20000])
const defaultLinear = buildLinearPlan({ ...longBook, fromIndex: 0, toIndex: 1 })
eq(defaultLinear, {
  primaryChapterIndex: 0,
  focusFromIndex: 0,
  focusToIndex: 1,
  planStart: 0,
  planEnd: 40000,
  windowStart: 0,
  windowEnd: 12000,
  anchorStartAbs: null,
  anchorEndAbs: null,
  clippedByProgress: false,
  unreadBeforeChars: 0,
  remainingAfterChars: 28000,
  maxChars: 12000,
})
const withinProgress = buildLinearPlan({ ...bookD, fromIndex: 0, toIndex: 1, maxChapterExclusive: 2, maxChars: 1000 })
eq(
  [withinProgress.planStart, withinProgress.planEnd, withinProgress.windowStart, withinProgress.windowEnd, withinProgress.clippedByProgress, withinProgress.unreadBeforeChars, withinProgress.remainingAfterChars],
  [0, 4000, 0, 1000, false, 0, 3000],
  'linear range wholly inside progress is allowed',
)
const blockedLinear = expectAppError(
  () => buildLinearPlan({ ...bookD, fromIndex: 1, toIndex: 2, maxChapterExclusive: 2 }),
  'PROGRESS_BLOCKED', 'range crosses progress', 403,
)
ok(blockedLinear.message.includes('阅读进度') && blockedLinear.message.includes('目录单元 2–3'), 'linear progress message names the requested units')
eq(blockedLinear.details, { fromIndex: 1, toIndex: 2, maxChapterExclusive: 2 })
expectAppError(() => buildLinearPlan({ ...bookD, fromIndex: 2, toIndex: 2, maxChapterExclusive: 2 }), 'PROGRESS_BLOCKED', 'single unit beyond progress', 403)
expectAppError(() => buildLinearPlan({ ...bookD, fromIndex: 0, toIndex: 0, maxChapterExclusive: 0 }), 'PROGRESS_BLOCKED', 'zero progress ceiling', 403)

expectArg('buildLinearPlan()', () => buildLinearPlan())
expectArg('buildLinearPlan(null)', () => buildLinearPlan(null))
expectArg('buildLinearPlan([])', () => buildLinearPlan([]))
const validLinearInput = { ...bookD, fromIndex: 1, toIndex: 2 }
expectArg('from > to', () => buildLinearPlan({ ...validLinearInput, fromIndex: 2, toIndex: 1 }))
for (const [label, value] of [['negative', -1], ['out of range', 3], ['fraction', 1.5], ['string', '1'], ['null', null], ['missing', undefined]]) {
  expectArg(`fromIndex ${label}`, () => buildLinearPlan({ ...validLinearInput, fromIndex: value }))
  expectArg(`toIndex ${label}`, () => buildLinearPlan({ ...validLinearInput, toIndex: value }))
}
for (const [label, value] of [['negative', -1], ['above count', 4], ['fraction', 1.5], ['string', '3'], ['null', null]]) {
  expectArg(`linear maxChapterExclusive ${label}`, () => buildLinearPlan({ ...validLinearInput, maxChapterExclusive: value }))
}
for (const [label, value] of [['below min', 255], ['above max', 60001], ['fraction', 1000.5], ['string', '1000'], ['null', null]]) {
  expectArg(`linear maxChars ${label}`, () => buildLinearPlan({ ...validLinearInput, maxChars: value }))
}
expectArg('linear starts gap', () => buildLinearPlan({ ...validLinearInput, starts: [0, 1000, 4001] }))
expectArg('linear lengths missing', () => buildLinearPlan({ ...validLinearInput, lengths: undefined }))

// ---------------------------------------------------------------------------
// 8. Continuation: advancePlan on an existing plan.
// ---------------------------------------------------------------------------
const advanced = advancePlan(balanced, balanced.windowEnd, 1000)
eq(advanced, { ...balanced, windowStart: 3025, windowEnd: 4000, unreadBeforeChars: 2025, remainingAfterChars: 0, maxChars: 1000 })
ok(advanced !== balanced, 'advancePlan returns a new object')
eq([balanced.windowStart, balanced.windowEnd, balanced.unreadBeforeChars, balanced.remainingAfterChars], [2025, 3025, 1025, 975], 'input plan is not mutated')

const frozen = Object.freeze({ ...single })
const frozenAdvance = advancePlan(frozen, frozen.windowEnd, 600)
eq(
  [frozenAdvance.windowStart, frozenAdvance.windowEnd, frozenAdvance.unreadBeforeChars, frozenAdvance.remainingAfterChars, frozenAdvance.maxChars, frozenAdvance.primaryChapterIndex, frozenAdvance.focusFromIndex, frozenAdvance.focusToIndex, frozenAdvance.anchorStartAbs],
  [2000, 2600, 1000, 1400, 600, 1, 1, 1, null],
  'advancePlan works on a frozen plan and keeps anchor/focus fields',
)

// Changing maxChars between continuations still uses the original plan range.
const seq1 = advancePlan(range, 1000, 2000)
eq([seq1.windowStart, seq1.windowEnd, seq1.unreadBeforeChars, seq1.remainingAfterChars, seq1.maxChars], [1000, 3000, 1000, 1800, 2000])
const seq2 = advancePlan(range, 3000, 60000)
eq([seq2.windowStart, seq2.windowEnd, seq2.unreadBeforeChars, seq2.remainingAfterChars], [3000, 4800, 3000, 0])
const seqEnd = advancePlan(range, range.planEnd, 256)
eq([seqEnd.windowStart, seqEnd.windowEnd, seqEnd.unreadBeforeChars, seqEnd.remainingAfterChars], [4800, 4800, 4800, 0], 'nextAbs === planEnd yields an empty final window')
const firstStep = advancePlan(range, range.planStart + 1, 256)
eq([firstStep.windowStart, firstStep.windowEnd, firstStep.unreadBeforeChars, firstStep.remainingAfterChars], [1, 257, 1, 4543], 'nextAbs = planStart + 1 is allowed')

// maxChars omitted: use the plan's own budget, else the default 12000.
const defaultBudgetAdvance = advancePlan(single, 2000)
eq([defaultBudgetAdvance.windowStart, defaultBudgetAdvance.windowEnd, defaultBudgetAdvance.maxChars, defaultBudgetAdvance.remainingAfterChars], [2000, 3000, 1000, 1000])
const manualAdvance = advancePlan({ planStart: 0, planEnd: 50000 }, 1000)
eq([manualAdvance.windowStart, manualAdvance.windowEnd, manualAdvance.maxChars, manualAdvance.unreadBeforeChars, manualAdvance.remainingAfterChars], [1000, 13000, 12000, 1000, 37000])

for (const [label, value] of [['planStart itself', range.planStart], ['below planStart', -1], ['above planEnd', 4801], ['fraction', 1000.5], ['NaN', NaN], ['Infinity', Infinity], ['string', '1000'], ['null', null], ['missing', undefined], ['object', {}]]) {
  expectCursor(`advance nextAbs ${label}`, () => advancePlan(range, value, 1000))
}
for (const [label, value] of [['null', null], ['undefined', undefined], ['array', []], ['empty object', {}], ['missing planEnd', { planStart: 0 }], ['negative planStart', { planStart: -1, planEnd: 10 }], ['planEnd below planStart', { planStart: 10, planEnd: 5 }], ['fraction planStart', { planStart: 0.5, planEnd: 10 }], ['string planEnd', { planStart: 0, planEnd: '10' }], ['NaN planStart', { planStart: NaN, planEnd: 10 }]]) {
  expectArg(`advance plan ${label}`, () => advancePlan(value, 1, 1000))
}
for (const [label, value] of [['below min', 255], ['above max', 60001], ['fraction', 500.5], ['string', '1000'], ['null', null]]) {
  expectArg(`advance maxChars ${label}`, () => advancePlan(range, 1000, value))
}
expectArg('advance invalid plan.maxChars fallback', () => advancePlan({ planStart: 0, planEnd: 1000, maxChars: 100 }, 10))

// ---------------------------------------------------------------------------
// 9. Opaque cursors: encode/decode roundtrip, plan fields, strict validation.
// ---------------------------------------------------------------------------
const minimalCursor = { v: 1, bookId: '雾港来信-1a2b3c4d', chapterCount: 5, totalChars: 5000, planStart: 1000, planEnd: 4000, nextAbs: 3025 }
const minimalToken = encodeCursor(minimalCursor)
ok(typeof minimalToken === 'string' && minimalToken.length > 0, 'token is a non-empty string')
ok(/^[A-Za-z0-9_-]+$/.test(minimalToken), 'token is unpadded base64url')
ok(!minimalToken.includes('=') && !minimalToken.includes('+') && !minimalToken.includes('/'), 'token uses the URL-safe alphabet only')
ok(minimalToken.length <= CONTEXT_LIMITS.cursor.maxLength, 'token within the length limit')
eq(decodeCursor(minimalToken), minimalCursor, 'minimal cursor roundtrip')
eq(JSON.parse(Buffer.from(minimalToken, 'base64url').toString('utf8')), minimalCursor, 'token payload is plain JSON')
eq(encodeCursor(minimalCursor), minimalToken, 'encoding is deterministic')

// A plan spread plus book fields roundtrips every optional plan-context field.
const fullCursor = { ...balanced, v: 1, bookId: 'book-测试-0001', chapterCount: 5, totalChars: 5000, nextAbs: balanced.windowEnd }
const fullToken = encodeCursor(fullCursor)
eq(decodeCursor(fullToken), {
  v: 1,
  bookId: 'book-测试-0001',
  chapterCount: 5,
  totalChars: 5000,
  planStart: 1000,
  planEnd: 4000,
  nextAbs: 3025,
  primaryChapterIndex: 2,
  focusFromIndex: 1,
  focusToIndex: 3,
  anchorStartAbs: 2500,
  anchorEndAbs: 2550,
  clippedByProgress: false,
  maxChars: 1000,
}, 'plan fields roundtrip')
const decodedFull = decodeCursor(fullToken)
ok(!('windowStart' in decodedFull) && !('windowEnd' in decodedFull) && !('remainingAfterChars' in decodedFull), 'derived window fields are not stored in the cursor')
const resumed = advancePlan(decodedFull, decodedFull.nextAbs, 12000)
eq(
  [resumed.windowStart, resumed.windowEnd, resumed.unreadBeforeChars, resumed.remainingAfterChars, resumed.primaryChapterIndex, resumed.focusFromIndex, resumed.focusToIndex, resumed.anchorStartAbs, resumed.anchorEndAbs, resumed.clippedByProgress],
  [3025, 4000, 2025, 0, 2, 1, 3, 2500, 2550, false],
  'decoded cursor feeds advancePlan',
)

// Linear plans carry null anchors; a progress-clipped plan keeps its flag.
const linearPlan = buildLinearPlan({ ...bookD, fromIndex: 1, toIndex: 2, maxChars: 1000 })
const linearCursor = { ...linearPlan, v: 1, bookId: 'book-d', chapterCount: 3, totalChars: 4800, nextAbs: linearPlan.windowEnd }
eq(decodeCursor(encodeCursor(linearCursor)), {
  v: 1,
  bookId: 'book-d',
  chapterCount: 3,
  totalChars: 4800,
  planStart: 1000,
  planEnd: 4800,
  nextAbs: 2000,
  primaryChapterIndex: 1,
  focusFromIndex: 1,
  focusToIndex: 2,
  anchorStartAbs: null,
  anchorEndAbs: null,
  clippedByProgress: false,
  maxChars: 1000,
}, 'linear plan cursor keeps null anchors')
const clippedCursor = { ...lastAllowed, v: 1, bookId: 'book-b', chapterCount: 5, totalChars: 5000, nextAbs: lastAllowed.windowEnd }
const clippedDecoded = decodeCursor(encodeCursor(clippedCursor))
eq([clippedDecoded.clippedByProgress, clippedDecoded.focusFromIndex, clippedDecoded.focusToIndex, clippedDecoded.nextAbs], [true, 1, 2, 3000], 'clippedByProgress flag roundtrips')
eq(decodeCursor(encodeCursor({ ...minimalCursor, bookTitle: '雾港来信', note: 'x', windowStart: 123 })), minimalCursor, 'unknown encode fields are dropped')
eq(decodeCursor(encodeCursor({ ...minimalCursor, primaryChapterIndex: undefined, anchorStartAbs: undefined })), minimalCursor, 'undefined optional encode fields are treated as absent')

// Valid edge values.
const longIdCursor = { ...minimalCursor, bookId: 'b'.repeat(200) }
eq(decodeCursor(encodeCursor(longIdCursor)), longIdCursor, '200-character bookId accepted')
eq(decodeCursor(`  \n${minimalToken}\t `), minimalCursor, 'surrounding whitespace tolerated')
const singleUnitCursor = { v: 1, bookId: 'b', chapterCount: 1, totalChars: 1001, planStart: 1000, planEnd: 1001, nextAbs: 1001 }
eq(decodeCursor(encodeCursor(singleUnitCursor)), singleUnitCursor, 'single-unit book with cursor at planEnd/totalChars')
const maxEndCursor = { ...minimalCursor, planStart: 4999, planEnd: 5000, nextAbs: 5000 }
eq(decodeCursor(encodeCursor(maxEndCursor)), maxEndCursor, 'plan ending at totalChars accepted')
eq(decodeCursor(encodeCursor({ ...minimalCursor, nextAbs: 1001 })), { ...minimalCursor, nextAbs: 1001 }, 'nextAbs = planStart + 1 accepted')
eq(decodeCursor(encodeCursor({ ...minimalCursor, nextAbs: 4000 })), { ...minimalCursor, nextAbs: 4000 }, 'nextAbs = planEnd accepted')
const optionalMax = { ...minimalCursor, primaryChapterIndex: 4, focusFromIndex: 4, focusToIndex: 4, anchorStartAbs: 1000, anchorEndAbs: 4000, clippedByProgress: true, maxChars: 60000 }
eq(decodeCursor(encodeCursor(optionalMax)), optionalMax, 'optional fields at upper bounds accepted')
const optionalMin = { ...minimalCursor, primaryChapterIndex: 0, focusFromIndex: 0, focusToIndex: 4, anchorStartAbs: null, anchorEndAbs: null, clippedByProgress: false, maxChars: 256 }
eq(decodeCursor(encodeCursor(optionalMin)), optionalMin, 'optional fields at lower bounds/null accepted')

function tokenOf(payload) {
  let text
  if (typeof payload === 'string') {
    text = payload
  } else {
    const json = JSON.stringify(payload)
    text = json === undefined ? 'undefined' : json
  }
  return Buffer.from(text, 'utf8').toString('base64url')
}

function expectBadToken(label, token) {
  return expectCursor(`decode ${label}`, () => decodeCursor(token))
}

// Both encodeCursor and decodeCursor reject the same invalid cursor payloads.
function expectBadCursor(label, cursor) {
  expectCursor(`encode ${label}`, () => encodeCursor(cursor))
  expectBadToken(label, tokenOf(cursor))
}

for (const [label, value] of [['null', null], ['undefined', undefined], ['string', 'x'], ['number', 1], ['array', []], ['boolean', true]]) {
  expectBadCursor(label, value)
}
for (const key of Object.keys(minimalCursor)) {
  const copy = { ...minimalCursor }
  delete copy[key]
  expectBadCursor(`missing ${key}`, copy)
  expectBadCursor(`undefined ${key}`, { ...minimalCursor, [key]: undefined })
}
for (const value of [2, 0, '1', true, null, 1.5]) expectBadCursor(`v=${String(value)}`, { ...minimalCursor, v: value })
for (const [label, value] of [['empty', ''], ['blank', '   '], ['number', 123], ['null', null], ['too long', 'b'.repeat(201)], ['control char', 'bad\u0000id'], ['newline', 'bad\nid']]) {
  expectBadCursor(`bookId ${label}`, { ...minimalCursor, bookId: value })
}
for (const value of [0, -1, 1.5, '5', null]) expectBadCursor(`chapterCount=${String(value)}`, { ...minimalCursor, chapterCount: value })
expectBadCursor('chapterCount above cap', { ...minimalCursor, chapterCount: 1_000_001 })
for (const value of [-1, 1.5, '5000', null, 3999, 1_000_000_001]) expectBadCursor(`totalChars=${String(value)}`, { ...minimalCursor, totalChars: value })
for (const value of [-1, 1.5, '1000', null, 5000, 5001]) expectBadCursor(`planStart=${String(value)}`, { ...minimalCursor, planStart: value })
for (const value of [1000, 999, 4000.5, '4000', null, 5001]) expectBadCursor(`planEnd=${String(value)}`, { ...minimalCursor, planEnd: value })
for (const value of [1000, 999, 4001, 3025.5, '3025', null, -5]) expectBadCursor(`nextAbs=${String(value)}`, { ...minimalCursor, nextAbs: value })
for (const value of [-1, 5, 1.5, '2', null]) expectBadCursor(`primaryChapterIndex=${String(value)}`, { ...minimalCursor, primaryChapterIndex: value })
for (const value of [-1, 5, 1.5, '1', null]) {
  expectBadCursor(`focusFromIndex=${String(value)}`, { ...minimalCursor, focusFromIndex: value })
  expectBadCursor(`focusToIndex=${String(value)}`, { ...minimalCursor, focusToIndex: value })
}
expectBadCursor('focusFrom > focusTo', { ...minimalCursor, focusFromIndex: 3, focusToIndex: 2 })
expectBadCursor('primary below focusFrom', { ...minimalCursor, primaryChapterIndex: 0, focusFromIndex: 1, focusToIndex: 3 })
expectBadCursor('primary above focusTo', { ...minimalCursor, primaryChapterIndex: 4, focusFromIndex: 1, focusToIndex: 3 })
expectBadCursor('primary below only focusFrom', { ...minimalCursor, primaryChapterIndex: 2, focusFromIndex: 3 })
expectBadCursor('primary above only focusTo', { ...minimalCursor, primaryChapterIndex: 2, focusToIndex: 1 })
for (const [label, value] of [['string', '1000'], ['negative', -1], ['fraction', 1500.5], ['below planStart', 999], ['above planEnd', 4001]]) {
  expectBadCursor(`anchorStartAbs ${label}`, { ...minimalCursor, anchorStartAbs: value, anchorEndAbs: 3025 })
}
for (const [label, value] of [['string', '3025'], ['negative', -1], ['fraction', 3025.5], ['below planStart', 999], ['above planEnd', 4001]]) {
  expectBadCursor(`anchorEndAbs ${label}`, { ...minimalCursor, anchorStartAbs: 2500, anchorEndAbs: value })
}
expectBadCursor('anchorStart null with numeric end', { ...minimalCursor, anchorStartAbs: null, anchorEndAbs: 3025 })
expectBadCursor('anchorStart numeric with null end', { ...minimalCursor, anchorStartAbs: 2500, anchorEndAbs: null })
expectBadCursor('anchorStart > anchorEnd', { ...minimalCursor, anchorStartAbs: 3000, anchorEndAbs: 2900 })
expectBadCursor('anchorStart without anchorEnd', { ...minimalCursor, anchorStartAbs: 2500 })
expectBadCursor('anchorEnd without anchorStart', { ...minimalCursor, anchorEndAbs: 2500 })
for (const value of ['true', 1, 0, null]) expectBadCursor(`clippedByProgress=${String(value)}`, { ...minimalCursor, clippedByProgress: value })
for (const value of [255, 60001, 1000.5, '1000', null]) expectBadCursor(`cursor maxChars=${String(value)}`, { ...minimalCursor, maxChars: value })

// Malformed tokens (decoded from raw bytes/strings, bypassing encodeCursor).
for (const [label, value] of [['null', null], ['undefined', undefined], ['number', 123], ['object', {}], ['array', []], ['boolean', true]]) {
  expectBadToken(`non-string ${label}`, value)
}
for (const [label, value] of [['empty', ''], ['spaces', '   \n\t'], ['not base64url', 'not a cursor!'], ['plus sign', `${minimalToken}+`], ['slash', `${minimalToken}/`], ['padding', `${minimalToken}=`], ['double padding', `${minimalToken}==`], ['inner whitespace', `${minimalToken.slice(0, 12)} ${minimalToken.slice(12)}`], ['unicode char', `${minimalToken}。`]]) {
  expectBadToken(label, value)
}
expectBadToken('over length limit', 'A'.repeat(4097))
expectBadToken('over length limit from oversized payload', tokenOf({ ...minimalCursor, pad: 'x'.repeat(5000) }))
expectBadToken('truncated by 6 chars', minimalToken.slice(0, -6))
expectBadToken('truncated to 4 chars', minimalToken.slice(0, 4))
const tail = minimalToken[minimalToken.length - 1]
expectBadToken('last character corrupted', minimalToken.slice(0, -1) + (tail === 'A' ? 'B' : 'A'))
for (const [label, text] of [['empty text', ''], ['plain text', 'hello'], ['broken json', '{"v":1,'], ['json null', 'null'], ['json array', '[]'], ['json number', '123'], ['json string', '"text"'], ['json boolean', 'true']]) {
  expectBadToken(`payload ${label}`, tokenOf(text))
}
expectBadToken('invalid utf-8 bytes', Buffer.from([0xff, 0xfe, 0xfd, 0x80]).toString('base64url'))
expectBadToken('unknown field token', tokenOf({ ...minimalCursor, extra: 1 }))
expectBadToken('non-canonical field token', tokenOf({ ...minimalCursor, windowStart: 1 }))
expectBadToken('__proto__ field token', tokenOf('{"v":1,"bookId":"b","chapterCount":1,"totalChars":10,"planStart":0,"planEnd":10,"nextAbs":5,"__proto__":{"polluted":true}}'))
ok(({}).polluted === undefined, 'no prototype pollution from cursor payloads')
expectBadToken('v wrong', tokenOf({ ...minimalCursor, v: 2 }))
expectBadToken('nextAbs beyond planEnd', tokenOf({ ...minimalCursor, nextAbs: 4001 }))
expectBadToken('nextAbs at planStart', tokenOf({ ...minimalCursor, nextAbs: 1000 }))
expectBadToken('planStart negative', tokenOf({ ...minimalCursor, planStart: -1 }))
expectBadToken('planEnd before planStart', tokenOf({ ...minimalCursor, planEnd: 999 }))
expectBadToken('planEnd beyond totalChars', tokenOf({ ...minimalCursor, planEnd: 5001 }))
expectBadToken('chapterCount zero', tokenOf({ ...minimalCursor, chapterCount: 0 }))
expectBadToken('totalChars fractional', tokenOf({ ...minimalCursor, totalChars: 5000.5 }))
expectBadToken('bookId blank', tokenOf({ ...minimalCursor, bookId: '   ' }))
expectBadToken('primary outside focus', tokenOf({ ...minimalCursor, primaryChapterIndex: 4, focusFromIndex: 1, focusToIndex: 3 }))
expectBadToken('anchorStart beyond planEnd', tokenOf({ ...minimalCursor, anchorStartAbs: 2500, anchorEndAbs: 4001 }))
expectBadToken('cursor maxChars below min', tokenOf({ ...minimalCursor, maxChars: 255 }))
expectBadToken('clippedByProgress not boolean', tokenOf({ ...minimalCursor, clippedByProgress: 'true' }))

console.log(`context window tests passed: ${checks} checks`, {
  defaults: { beforeChars: CONTEXT_LIMITS.beforeChars.default, afterChars: CONTEXT_LIMITS.afterChars.default, maxChars: CONTEXT_LIMITS.maxChars.default },
  cursorMaxLength: CONTEXT_LIMITS.cursor.maxLength,
  sampleTokenLength: minimalToken.length,
})
