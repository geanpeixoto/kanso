import { describe, expect, it } from 'vitest'
import { updateBucketProjection } from './allocator'
import { createDefaultPlan } from './defaults'
import {
  formatHorizonDuration,
  getEquivalentMonthlyRate,
  projectBucket,
  projectPlanSavings,
} from './projections'

describe('getEquivalentMonthlyRate', () => {
  it('returns 0 for zero or negative annual rates', () => {
    expect(getEquivalentMonthlyRate(0)).toBe(0)
    expect(getEquivalentMonthlyRate(-5)).toBe(0)
  })

  it('computes exact equivalent monthly compound rate from annual rate', () => {
    const monthly = getEquivalentMonthlyRate(12)
    expect(Math.pow(1 + monthly, 12) - 1).toBeCloseTo(0.12, 10)
  })
})

describe('projectBucket', () => {
  it('computes linear accumulation when annual rate is 0%', () => {
    const plan = createDefaultPlan()
    const travel = plan.buckets.find((b) => b.id === 'bucket-travel')
    expect(travel).toBeDefined()
    if (!travel) return

    const result = projectBucket({
      bucket: {
        ...travel,
        projection: {
          initialBalanceCents: 200_000,
          annualRatePercent: 0,
          goalCents: 800_000,
          goalFormula: null,
        },
      },
      horizonMonths: 12,
    })

    // 2.000 initial + 12 * 1.000 = 14.000
    expect(result.finalBalanceCents).toBe(1_400_000)
    expect(result.totalContributedCents).toBe(1_400_000)
    expect(result.totalInterestCents).toBe(0)
    // (8.000 - 2.000) / 1.000 = 6 months
    expect(result.goalReachedMonth).toBe(6)
    expect(result.points).toHaveLength(13)
  })

  it('compounds initial balance and end-of-month contributions at annual rate', () => {
    const plan = createDefaultPlan()
    const emergency = plan.buckets.find((b) => b.id === 'bucket-emergency')
    expect(emergency).toBeDefined()
    if (!emergency) return

    // R$ 10.000 initial, R$ 1.000/month, 12% a.a. for 12 months
    const result = projectBucket({
      bucket: {
        ...emergency,
        amountCents: 100_000,
        projection: {
          initialBalanceCents: 1_000_000,
          annualRatePercent: 12,
          goalCents: null,
          goalFormula: null,
        },
      },
      horizonMonths: 12,
    })

    // Initial R$ 10.000 grows to R$ 11.200; 12 monthly deposits of R$ 1.000 at end of month grow to ~R$ 12.641,66
    expect(result.totalContributedCents).toBe(2_200_000)
    expect(result.finalBalanceCents).toBeGreaterThan(2_380_000)
    expect(result.finalBalanceCents).toBeLessThan(2_390_000)
    expect(result.totalInterestCents).toBe(
      result.finalBalanceCents - result.totalContributedCents,
    )
    expect(result.goalReachedMonth).toBeNull()
  })

  it('finds goal month even when it lies beyond the selected horizon', () => {
    const plan = createDefaultPlan()
    const goals = plan.buckets.find((b) => b.id === 'bucket-goals')
    expect(goals).toBeDefined()
    if (!goals) return

    // R$ 1.000/month, 0% rate, goal R$ 30.000 -> 30 months, while horizon is 12 months
    const result = projectBucket({
      bucket: {
        ...goals,
        projection: {
          initialBalanceCents: 0,
          annualRatePercent: 0,
          goalCents: 3_000_000,
          goalFormula: null,
        },
      },
      horizonMonths: 12,
    })

    expect(result.goalReachedMonth).toBe(30)
  })

  it('returns 0 when initial balance already meets or exceeds goal', () => {
    const plan = createDefaultPlan()
    const goals = plan.buckets.find((b) => b.id === 'bucket-goals')
    expect(goals).toBeDefined()
    if (!goals) return

    const result = projectBucket({
      bucket: {
        ...goals,
        projection: {
          initialBalanceCents: 500_000,
          annualRatePercent: 10,
          goalCents: 400_000,
          goalFormula: null,
        },
      },
      horizonMonths: 12,
    })

    expect(result.goalReachedMonth).toBe(0)
  })
})

describe('projectPlanSavings', () => {
  it('aggregates only savings buckets and excludes expenses', () => {
    let plan = createDefaultPlan()
    const updated = updateBucketProjection({
      plan,
      bucketId: 'bucket-emergency',
      patch: { initialBalanceCents: 1_000_000, annualRatePercent: 10 },
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return
    plan = updated.plan

    const consolidated = projectPlanSavings({ plan, horizonMonths: 24 })

    // Default savings buckets: Investimentos (1000) + Reserva de emergência (1500) + Viagens (1000) = 3500/month
    expect(consolidated.buckets).toHaveLength(3)
    expect(consolidated.totalMonthlyContributionCents).toBe(350_000)
    expect(consolidated.totalInitialBalanceCents).toBe(1_000_000)

    const sumFinals = consolidated.buckets.reduce(
      (sum, b) => sum + b.finalBalanceCents,
      0,
    )
    expect(consolidated.finalBalanceCents).toBe(sumFinals)
    expect(consolidated.points).toHaveLength(25)
  })
})

describe('formatHorizonDuration', () => {
  it('formats months and years in natural Portuguese', () => {
    expect(formatHorizonDuration(0)).toBe('Meta já atingida')
    expect(formatHorizonDuration(1)).toBe('1 mês')
    expect(formatHorizonDuration(8)).toBe('8 meses')
    expect(formatHorizonDuration(12)).toBe('1 ano')
    expect(formatHorizonDuration(13)).toBe('1 ano e 1 mês')
    expect(formatHorizonDuration(26)).toBe('2 anos e 2 meses')
  })
})
