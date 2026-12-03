export const BUCKET_COLORS = [
  'slate',
  'stone',
  'red',
  'orange',
  'amber',
  'lime',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'rose',
] as const

export type BucketColor = (typeof BUCKET_COLORS)[number]

export type BucketKind = 'expense' | 'savings'

export type LockMode = 'none' | 'amount' | 'percent' | 'formula'

export type BucketLock =
  | { readonly kind: 'none' }
  | { readonly kind: 'amount' }
  | { readonly kind: 'percent'; readonly percent: number }
  | { readonly kind: 'formula'; readonly expression: string }

export interface SavingsProjection {
  readonly initialBalanceCents: number
  readonly annualRatePercent: number
  readonly goalCents: number | null
  readonly goalFormula: string | null
}

export interface IncomeSource {
  readonly id: string
  readonly name: string
  readonly amountCents: number
  readonly active: boolean
}

export interface Bucket {
  readonly id: string
  readonly name: string
  readonly kind: BucketKind
  readonly amountCents: number
  readonly lock: BucketLock
  readonly color: BucketColor
  readonly projection: SavingsProjection
}

export interface AllocationPlan {
  readonly incomeSources: readonly IncomeSource[]
  readonly buckets: readonly Bucket[]
}

export type AllocationErrorCode =
  | 'NO_UNLOCKED_BUCKETS'
  | 'INCOME_BELOW_LOCKED_SUM'
  | 'CANNOT_REMOVE_LAST_UNLOCKED_WITH_BALANCE'
  | 'BUCKET_NOT_FOUND'
  | 'INCOME_SOURCE_NOT_FOUND'
  | 'NEGATIVE_AMOUNT'
  | 'INVALID_FORMULA'
  | 'FORMULA_CHAIN_NOT_ALLOWED'
  | 'FORMULA_BUCKET_LOCKED'

export type AllocationResult =
  | {
      readonly ok: true
      readonly plan: AllocationPlan
    }
  | {
      readonly ok: false
      readonly code: AllocationErrorCode
      readonly message: string
    }

export interface BucketBounds {
  readonly minCents: number
  readonly maxCents: number
  readonly canChange: boolean
}
