import { resolveEffectiveGoalCents } from './formula'
import type {
  AllocationPlan,
  Bucket,
  BucketColor,
  SavingsProjection,
} from './types'

export const DEFAULT_PROJECTION_HORIZON_MONTHS = 60
export const MAX_PROJECTION_HORIZON_MONTHS = 600
const GOAL_SEARCH_MAX_MONTHS = 600

export interface ProjectionPoint {
  readonly month: number
  readonly balanceCents: number
  readonly contributedCents: number
  readonly interestCents: number
}

export interface BucketProjection {
  readonly bucketId: string
  readonly name: string
  readonly color: BucketColor
  readonly monthlyContributionCents: number
  readonly projection: SavingsProjection
  readonly effectiveGoalCents: number | null
  readonly points: readonly ProjectionPoint[]
  readonly finalBalanceCents: number
  readonly totalContributedCents: number
  readonly totalInterestCents: number
  readonly goalReachedMonth: number | null
}

export interface ConsolidatedProjection {
  readonly horizonMonths: number
  readonly totalMonthlyContributionCents: number
  readonly totalInitialBalanceCents: number
  readonly finalBalanceCents: number
  readonly totalContributedCents: number
  readonly totalInterestCents: number
  readonly points: readonly ProjectionPoint[]
  readonly buckets: readonly BucketProjection[]
}

export function createDefaultSavingsProjection(): SavingsProjection {
  return {
    initialBalanceCents: 0,
    annualRatePercent: 0,
    goalCents: null,
    goalFormula: null,
  }
}

export function getEquivalentMonthlyRate(annualRatePercent: number): number {
  if (!Number.isFinite(annualRatePercent) || annualRatePercent <= 0) {
    return 0
  }
  return Math.pow(1 + annualRatePercent / 100, 1 / 12) - 1
}

function findGoalReachedMonth(params: {
  readonly initialBalanceCents: number
  readonly monthlyContributionCents: number
  readonly monthlyRate: number
  readonly goalCents: number | null
}): number | null {
  const {
    initialBalanceCents,
    monthlyContributionCents,
    monthlyRate,
    goalCents,
  } = params

  if (goalCents === null) {
    return null
  }
  if (initialBalanceCents >= goalCents) {
    return 0
  }
  if (monthlyContributionCents <= 0 && (monthlyRate <= 0 || initialBalanceCents <= 0)) {
    return null
  }

  let runningBalance = initialBalanceCents
  for (let month = 1; month <= GOAL_SEARCH_MAX_MONTHS; month += 1) {
    runningBalance = runningBalance * (1 + monthlyRate) + monthlyContributionCents
    if (Math.round(runningBalance) >= goalCents) {
      return month
    }
  }
  return null
}

export function projectBucket(params: {
  readonly bucket: Bucket
  readonly horizonMonths: number
  readonly effectiveGoalCents?: number | null
}): BucketProjection {
  const { bucket } = params
  const horizonMonths = Math.max(
    1,
    Math.min(MAX_PROJECTION_HORIZON_MONTHS, Math.round(params.horizonMonths)),
  )
  const { initialBalanceCents, annualRatePercent } = bucket.projection
  const effectiveGoalCents =
    params.effectiveGoalCents !== undefined
      ? params.effectiveGoalCents
      : bucket.projection.goalCents
  const monthlyContributionCents = bucket.amountCents
  const monthlyRate = getEquivalentMonthlyRate(annualRatePercent)

  const points: ProjectionPoint[] = [
    {
      month: 0,
      balanceCents: initialBalanceCents,
      contributedCents: initialBalanceCents,
      interestCents: 0,
    },
  ]

  let runningBalance = initialBalanceCents
  for (let month = 1; month <= horizonMonths; month += 1) {
    runningBalance =
      runningBalance * (1 + monthlyRate) + monthlyContributionCents
    const balanceCents = Math.round(runningBalance)
    const contributedCents =
      initialBalanceCents + month * monthlyContributionCents
    const interestCents = Math.max(0, balanceCents - contributedCents)
    points.push({
      month,
      balanceCents,
      contributedCents,
      interestCents,
    })
  }

  const lastPoint = points[points.length - 1] ?? {
    month: 0,
    balanceCents: initialBalanceCents,
    contributedCents: initialBalanceCents,
    interestCents: 0,
  }

  const goalReachedMonth = findGoalReachedMonth({
    initialBalanceCents,
    monthlyContributionCents,
    monthlyRate,
    goalCents: effectiveGoalCents,
  })

  return {
    bucketId: bucket.id,
    name: bucket.name,
    color: bucket.color,
    monthlyContributionCents,
    projection: bucket.projection,
    effectiveGoalCents,
    points,
    finalBalanceCents: lastPoint.balanceCents,
    totalContributedCents: lastPoint.contributedCents,
    totalInterestCents: lastPoint.interestCents,
    goalReachedMonth,
  }
}

export function projectPlanSavings(params: {
  readonly plan: AllocationPlan
  readonly horizonMonths: number
}): ConsolidatedProjection {
  const horizonMonths = Math.max(
    1,
    Math.min(MAX_PROJECTION_HORIZON_MONTHS, Math.round(params.horizonMonths)),
  )
  const savingsBuckets = params.plan.buckets.filter(
    (bucket) => bucket.kind === 'savings',
  )
  const bucketProjections = savingsBuckets.map((bucket) =>
    projectBucket({
      bucket,
      horizonMonths,
      effectiveGoalCents: resolveEffectiveGoalCents({
        plan: params.plan,
        bucket,
      }),
    }),
  )

  const points: ProjectionPoint[] = []
  for (let month = 0; month <= horizonMonths; month += 1) {
    let balanceCents = 0
    let contributedCents = 0
    let interestCents = 0
    for (const bp of bucketProjections) {
      const point = bp.points[month]
      if (point !== undefined) {
        balanceCents += point.balanceCents
        contributedCents += point.contributedCents
        interestCents += point.interestCents
      }
    }
    points.push({
      month,
      balanceCents,
      contributedCents,
      interestCents,
    })
  }

  const totalMonthlyContributionCents = bucketProjections.reduce(
    (sum, bp) => sum + bp.monthlyContributionCents,
    0,
  )
  const totalInitialBalanceCents = bucketProjections.reduce(
    (sum, bp) => sum + bp.projection.initialBalanceCents,
    0,
  )
  const lastPoint = points[points.length - 1] ?? {
    month: 0,
    balanceCents: 0,
    contributedCents: 0,
    interestCents: 0,
  }

  return {
    horizonMonths,
    totalMonthlyContributionCents,
    totalInitialBalanceCents,
    finalBalanceCents: lastPoint.balanceCents,
    totalContributedCents: lastPoint.contributedCents,
    totalInterestCents: lastPoint.interestCents,
    points,
    buckets: bucketProjections,
  }
}

export function formatHorizonDuration(months: number): string {
  if (months <= 0) {
    return 'Meta já atingida'
  }
  const years = Math.floor(months / 12)
  const remainingMonths = months % 12
  if (years === 0) {
    return remainingMonths === 1 ? '1 mês' : `${remainingMonths} meses`
  }
  const yearLabel = years === 1 ? '1 ano' : `${years} anos`
  if (remainingMonths === 0) {
    return yearLabel
  }
  const monthLabel =
    remainingMonths === 1 ? '1 mês' : `${remainingMonths} meses`
  return `${yearLabel} e ${monthLabel}`
}
