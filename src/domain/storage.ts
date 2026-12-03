import { getBucketsTotalCents, getTotalIncomeCents } from './allocator'
import { createDefaultPlan } from './defaults'
import {
  DEFAULT_PROJECTION_HORIZON_MONTHS,
  MAX_PROJECTION_HORIZON_MONTHS,
  createDefaultSavingsProjection,
} from './projections'
import {
  BUCKET_COLORS,
  type AllocationPlan,
  type Bucket,
  type BucketColor,
  type BucketKind,
  type BucketLock,
  type IncomeSource,
  type SavingsProjection,
} from './types'

const STORAGE_KEY = 'caixinhas-allocation-plan:v1'
const HORIZON_STORAGE_KEY = 'kanso-horizon-months:v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBucketColor(value: unknown): value is BucketColor {
  return (
    typeof value === 'string' &&
    BUCKET_COLORS.some((color) => color === value)
  )
}

function parseBucketLock(record: Record<string, unknown>): BucketLock | null {
  const { lock, locked } = record
  if (isRecord(lock)) {
    if (lock.kind === 'none') {
      return { kind: 'none' }
    }
    if (lock.kind === 'amount') {
      return { kind: 'amount' }
    }
    if (
      lock.kind === 'percent' &&
      typeof lock.percent === 'number' &&
      Number.isFinite(lock.percent) &&
      lock.percent >= 0
    ) {
      return { kind: 'percent', percent: lock.percent }
    }
    if (
      lock.kind === 'formula' &&
      typeof lock.expression === 'string' &&
      lock.expression.trim() !== ''
    ) {
      return { kind: 'formula', expression: lock.expression }
    }
    return null
  }

  // Migrate v1 boolean `locked` field cleanly
  if (typeof locked === 'boolean') {
    return locked ? { kind: 'amount' } : { kind: 'none' }
  }

  return null
}

function parseIncomeSource(value: unknown): IncomeSource | null {
  if (!isRecord(value)) {
    return null
  }
  const { id, name, amountCents, active } = value
  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof amountCents !== 'number' ||
    !Number.isInteger(amountCents) ||
    amountCents < 0 ||
    typeof active !== 'boolean'
  ) {
    return null
  }
  return { id, name, amountCents, active }
}

const LEGACY_SAVINGS_IDS = new Set([
  'bucket-goals',
  'bucket-emergency',
  'bucket-travel',
])

function inferLegacyBucketKind(id: string, name: string): BucketKind {
  if (LEGACY_SAVINGS_IDS.has(id)) {
    return 'savings'
  }
  const normalized = name.toLowerCase()
  if (
    normalized.includes('caixinha') ||
    normalized.includes('reserva') ||
    normalized.includes('investimento')
  ) {
    return 'savings'
  }
  return 'expense'
}

function parseBucketKind(
  record: Record<string, unknown>,
  id: string,
  name: string,
): BucketKind | null {
  const { kind } = record
  if (kind === undefined) {
    return inferLegacyBucketKind(id, name)
  }
  if (kind === 'expense' || kind === 'savings') {
    return kind
  }
  return null
}

function parseSavingsProjection(
  record: Record<string, unknown>,
): SavingsProjection | null {
  const { projection } = record
  if (projection === undefined) {
    return createDefaultSavingsProjection()
  }
  if (!isRecord(projection)) {
    return null
  }
  const { initialBalanceCents, annualRatePercent, goalCents, goalFormula } =
    projection
  if (
    typeof initialBalanceCents !== 'number' ||
    !Number.isInteger(initialBalanceCents) ||
    initialBalanceCents < 0 ||
    typeof annualRatePercent !== 'number' ||
    !Number.isFinite(annualRatePercent) ||
    annualRatePercent < 0
  ) {
    return null
  }
  if (
    goalCents !== null &&
    (typeof goalCents !== 'number' ||
      !Number.isInteger(goalCents) ||
      goalCents < 0)
  ) {
    return null
  }
  if (
    goalFormula !== undefined &&
    goalFormula !== null &&
    (typeof goalFormula !== 'string' || goalFormula.trim() === '')
  ) {
    return null
  }
  return {
    initialBalanceCents,
    annualRatePercent,
    goalCents,
    goalFormula: goalFormula ?? null,
  }
}

function parseBucket(value: unknown): Bucket | null {
  if (!isRecord(value)) {
    return null
  }
  const { id, name, amountCents, color } = value
  const lock = parseBucketLock(value)
  if (
    typeof id !== 'string' ||
    typeof name !== 'string' ||
    typeof amountCents !== 'number' ||
    !Number.isInteger(amountCents) ||
    amountCents < 0 ||
    lock === null ||
    !isBucketColor(color)
  ) {
    return null
  }
  const kind = parseBucketKind(value, id, name)
  const projection = parseSavingsProjection(value)
  if (kind === null || projection === null) {
    return null
  }
  return { id, name, kind, amountCents, lock, color, projection }
}

export function parsePlanValue(parsed: unknown): AllocationPlan | null {
  if (!isRecord(parsed)) {
    return null
  }

  const { incomeSources: rawSources, buckets: rawBuckets } = parsed
  if (!Array.isArray(rawSources) || !Array.isArray(rawBuckets)) {
    return null
  }

  const incomeSources: IncomeSource[] = []
  for (const item of rawSources) {
    const source = parseIncomeSource(item)
    if (!source) {
      return null
    }
    incomeSources.push(source)
  }

  const buckets: Bucket[] = []
  for (const item of rawBuckets) {
    const bucket = parseBucket(item)
    if (!bucket) {
      return null
    }
    buckets.push(bucket)
  }

  if (getBucketsTotalCents(buckets) !== getTotalIncomeCents(incomeSources)) {
    return null
  }

  return { incomeSources, buckets }
}

export function parseStoredPlan(raw: string): AllocationPlan | null {
  try {
    return parsePlanValue(JSON.parse(raw))
  } catch {
    return null
  }
}

export function isValidHorizonMonths(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_PROJECTION_HORIZON_MONTHS
  )
}

export function loadHorizonFromStorage(): number {
  if (typeof window === 'undefined') {
    return DEFAULT_PROJECTION_HORIZON_MONTHS
  }
  try {
    const raw = window.localStorage.getItem(HORIZON_STORAGE_KEY)
    const value = raw === null ? Number.NaN : Number(raw)
    return isValidHorizonMonths(value) ? value : DEFAULT_PROJECTION_HORIZON_MONTHS
  } catch {
    return DEFAULT_PROJECTION_HORIZON_MONTHS
  }
}

export function saveHorizonToStorage(months: number): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(HORIZON_STORAGE_KEY, String(months))
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function loadPlanFromStorage(): AllocationPlan {
  if (typeof window === 'undefined') {
    return createDefaultPlan()
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return createDefaultPlan()
    }
    return parseStoredPlan(raw) ?? createDefaultPlan()
  } catch {
    return createDefaultPlan()
  }
}

export function savePlanToStorage(plan: AllocationPlan): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function clearPlanStorage(): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}
