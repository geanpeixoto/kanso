import { describe, expect, it } from 'vitest'
import {
  addBucket,
  changeBucketColor,
  changeBucketKind,
  distributeLargestRemainder,
  getBucketBounds,
  getBucketsTotalByKindCents,
  getBucketsTotalCents,
  getTotalIncomeCents,
  moveBucketToKind,
  removeBucket,
  reorderBuckets,
  reorderIncomeSources,
  toggleBucketLockMode,
  toggleIncomeSource,
  updateBucketAmount,
  updateBucketPercent,
  updateBucketProjection,
  updateIncomeSourceAmount,
} from './allocator'
import { createDefaultPlan } from './defaults'
import {
  formatBRL,
  parseBRLInput,
  parseIntegerInput,
  parsePercentInput,
} from './format'
import { parseStoredPlan } from './storage'

describe('distributeLargestRemainder', () => {
  it('preserves exact sum on repeating decimals', () => {
    const result = distributeLargestRemainder(100_000, [1, 1, 1])
    expect(result).toEqual([33_334, 33_333, 33_333])
    expect(result.reduce((a, b) => a + b, 0)).toBe(100_000)
  })

  it('falls back to equal split when all weights are zero', () => {
    const result = distributeLargestRemainder(10_000, [0, 0, 0, 0])
    expect(result).toEqual([2_500, 2_500, 2_500, 2_500])
  })
})

describe('default plan invariants', () => {
  it('starts balanced at R$ 10.000 with fixed bills and investments locked by amount', () => {
    const plan = createDefaultPlan()
    expect(getTotalIncomeCents(plan.incomeSources)).toBe(1_000_000)
    expect(getBucketsTotalCents(plan.buckets)).toBe(1_000_000)

    const fixed = plan.buckets.find((b) => b.id === 'bucket-fixed')
    const goals = plan.buckets.find((b) => b.id === 'bucket-goals')
    expect(fixed?.lock).toEqual({ kind: 'amount' })
    expect(goals?.lock).toEqual({ kind: 'amount' })
  })
})

describe('lock mode switching', () => {
  it('switches mutually exclusively between amount and percent locks', () => {
    const plan = createDefaultPlan()
    // Contas fixas starts locked by amount -> locking percent switches directly to percent
    const switched = toggleBucketLockMode({
      plan,
      bucketId: 'bucket-fixed',
      mode: 'percent',
    })
    expect(switched.ok).toBe(true)
    if (!switched.ok) return

    const fixed = switched.plan.buckets.find((b) => b.id === 'bucket-fixed')
    expect(fixed?.lock.kind).toBe('percent')

    // Toggling percent again unlocks it
    const unlocked = toggleBucketLockMode({
      plan: switched.plan,
      bucketId: 'bucket-fixed',
      mode: 'percent',
    })
    expect(unlocked.ok).toBe(true)
    if (!unlocked.ok) return

    expect(
      unlocked.plan.buckets.find((b) => b.id === 'bucket-fixed')?.lock,
    ).toEqual({ kind: 'none' })
  })
})

describe('updateBucketAmount', () => {
  it('redistributes delta proportionally among other unlocked buckets without touching amount or percent locked ones', () => {
    let plan = createDefaultPlan()
    // Lock Reserva de emergência by percent
    const lockedPct = toggleBucketLockMode({
      plan,
      bucketId: 'bucket-emergency',
      mode: 'percent',
    })
    expect(lockedPct.ok).toBe(true)
    if (!lockedPct.ok) return
    plan = lockedPct.plan

    const result = updateBucketAmount({
      plan,
      bucketId: 'bucket-travel',
      targetAmountCents: 200_000,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(getBucketsTotalCents(result.plan.buckets)).toBe(1_000_000)
    // Both amount-locked and percent-locked stayed untouched
    expect(
      result.plan.buckets.find((b) => b.id === 'bucket-fixed')?.amountCents,
    ).toBe(300_000)
    expect(
      result.plan.buckets.find((b) => b.id === 'bucket-emergency')?.amountCents,
    ).toBe(150_000)
    expect(
      result.plan.buckets.find((b) => b.id === 'bucket-travel')?.amountCents,
    ).toBe(200_000)
  })

  it('allows direct editing of a locked bucket while keeping its lock mode', () => {
    const plan = createDefaultPlan()
    const result = updateBucketAmount({
      plan,
      bucketId: 'bucket-fixed',
      targetAmountCents: 350_000,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const fixed = result.plan.buckets.find((b) => b.id === 'bucket-fixed')
    expect(fixed?.amountCents).toBe(350_000)
    expect(fixed?.lock).toEqual({ kind: 'amount' })
    expect(getBucketsTotalCents(result.plan.buckets)).toBe(1_000_000)
  })

  it('clamps target amount when exceeding available unlocked pool', () => {
    const plan = createDefaultPlan()
    const bounds = getBucketBounds(plan, 'bucket-travel')
    expect(bounds.maxCents).toBe(600_000)

    const result = updateBucketAmount({
      plan,
      bucketId: 'bucket-travel',
      targetAmountCents: 1_500_000,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(
      result.plan.buckets.find((b) => b.id === 'bucket-travel')?.amountCents,
    ).toBe(600_000)
    expect(getBucketsTotalCents(result.plan.buckets)).toBe(1_000_000)
  })

  it('rejects edits when all other buckets are locked', () => {
    let plan = createDefaultPlan()
    for (const bucket of plan.buckets) {
      if (bucket.lock.kind === 'none' && bucket.id !== 'bucket-travel') {
        const res = toggleBucketLockMode({
          plan,
          bucketId: bucket.id,
          mode: 'amount',
        })
        if (res.ok) plan = res.plan
      }
    }

    const result = updateBucketAmount({
      plan,
      bucketId: 'bucket-travel',
      targetAmountCents: 200_000,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.code).toBe('NO_UNLOCKED_BUCKETS')
    }
  })

  it('supports editing by percentage and updates stored lockedPercent', () => {
    let plan = createDefaultPlan()
    const locked = toggleBucketLockMode({
      plan,
      bucketId: 'bucket-emergency',
      mode: 'percent',
    })
    expect(locked.ok).toBe(true)
    if (!locked.ok) return
    plan = locked.plan

    const result = updateBucketPercent({
      plan,
      bucketId: 'bucket-emergency',
      targetPercent: 30,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const emergency = result.plan.buckets.find(
      (b) => b.id === 'bucket-emergency',
    )
    expect(emergency?.amountCents).toBe(300_000)
    expect(emergency?.lock).toEqual({ kind: 'percent', percent: 30 })
    expect(getBucketsTotalCents(result.plan.buckets)).toBe(1_000_000)
  })
})

describe('income source updates with amount and percent locks', () => {
  it('keeps amount-locked fixed in R$, scales percent-locked by exact %, and returns without drift on toggle off', () => {
    let plan = createDefaultPlan()
    // Set Reserva de emergência to 25% and lock its percentage
    const setPct = updateBucketPercent({
      plan,
      bucketId: 'bucket-emergency',
      targetPercent: 25,
    })
    expect(setPct.ok).toBe(true)
    if (!setPct.ok) return
    const lockPct = toggleBucketLockMode({
      plan: setPct.plan,
      bucketId: 'bucket-emergency',
      mode: 'percent',
    })
    expect(lockPct.ok).toBe(true)
    if (!lockPct.ok) return
    plan = lockPct.plan

    const initialEmergencyCents = plan.buckets.find(
      (b) => b.id === 'bucket-emergency',
    )?.amountCents
    expect(initialEmergencyCents).toBe(250_000) // 25% of 10.000

    // Turn extra income +R$ 2.000 ON -> TotalIncome = 12.000
    const extraOn = toggleIncomeSource({
      plan,
      incomeSourceId: 'income-extra',
    })
    expect(extraOn.ok).toBe(true)
    if (!extraOn.ok) return

    expect(getTotalIncomeCents(extraOn.plan.incomeSources)).toBe(1_200_000)
    expect(getBucketsTotalCents(extraOn.plan.buckets)).toBe(1_200_000)

    // Amount-locked stayed fixed in R$
    expect(
      extraOn.plan.buckets.find((b) => b.id === 'bucket-fixed')?.amountCents,
    ).toBe(300_000)
    expect(
      extraOn.plan.buckets.find((b) => b.id === 'bucket-goals')?.amountCents,
    ).toBe(100_000)

    // Percent-locked scaled to exact 25% of 12.000 = R$ 3.000
    expect(
      extraOn.plan.buckets.find((b) => b.id === 'bucket-emergency')
        ?.amountCents,
    ).toBe(300_000)

    // Turn extra income OFF -> returns to exact R$ 2.500 without rounding drift
    const extraOff = toggleIncomeSource({
      plan: extraOn.plan,
      incomeSourceId: 'income-extra',
    })
    expect(extraOff.ok).toBe(true)
    if (!extraOff.ok) return

    expect(
      extraOff.plan.buckets.find((b) => b.id === 'bucket-emergency')
        ?.amountCents,
    ).toBe(250_000)
  })

  it('blocks reducing income when amount-locked + percent-locked exceed new income', () => {
    let plan = createDefaultPlan()
    // Contas fixas = 3.000 (amount), Investimentos = 1.000 (amount) -> 4.000
    // Lock Reserva de emergência at 50% (percent)
    const setPct = updateBucketPercent({
      plan,
      bucketId: 'bucket-emergency',
      targetPercent: 50,
    })
    if (!setPct.ok) return
    const lockPct = toggleBucketLockMode({
      plan: setPct.plan,
      bucketId: 'bucket-emergency',
      mode: 'percent',
    })
    if (!lockPct.ok) return
    plan = lockPct.plan

    // Reduce income to R$ 6.000 -> amount-locked (4.000) + 50% of 6.000 (3.000) = 7.000 > 6.000
    const result = updateIncomeSourceAmount({
      plan,
      incomeSourceId: 'income-primary',
      amountCents: 600_000,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.code).toBe('INCOME_BELOW_LOCKED_SUM')
    }
  })
})

describe('add, remove, and reorder buckets', () => {
  it('adds new bucket at R$ 0 unlocked and redistributes balance on removal', () => {
    const plan = createDefaultPlan()
    const added = addBucket({ plan, name: 'Fundo reforma', id: 'bucket-new' })
    expect(added.ok).toBe(true)
    if (!added.ok) return

    const newBucket = added.plan.buckets.find((b) => b.id === 'bucket-new')
    expect(newBucket?.amountCents).toBe(0)
    expect(newBucket?.lock).toEqual({ kind: 'none' })
    expect(getBucketsTotalCents(added.plan.buckets)).toBe(1_000_000)

    const removed = removeBucket({
      plan: added.plan,
      bucketId: 'bucket-travel',
    })
    expect(removed.ok).toBe(true)
    if (!removed.ok) return

    expect(
      removed.plan.buckets.find((b) => b.id === 'bucket-travel'),
    ).toBeUndefined()
    expect(getBucketsTotalCents(removed.plan.buckets)).toBe(1_000_000)
  })

  it('reorders buckets and income sources while preserving balances', () => {
    const plan = createDefaultPlan()
    const reordered = reorderBuckets({
      plan,
      fromId: 'bucket-travel',
      toId: 'bucket-fixed',
    })
    expect(reordered.ok).toBe(true)
    if (!reordered.ok) return

    expect(reordered.plan.buckets[0]?.id).toBe('bucket-travel')
    expect(reordered.plan.buckets[1]?.id).toBe('bucket-fixed')
    expect(getBucketsTotalCents(reordered.plan.buckets)).toBe(1_000_000)

    const reorderedIncome = reorderIncomeSources({
      plan: reordered.plan,
      fromId: 'income-extra',
      toId: 'income-primary',
    })
    expect(reorderedIncome.ok).toBe(true)
    if (!reorderedIncome.ok) return

    expect(reorderedIncome.plan.incomeSources[0]?.id).toBe('income-extra')
    expect(getTotalIncomeCents(reorderedIncome.plan.incomeSources)).toBe(
      1_000_000,
    )
  })

  it('changes bucket color without altering balances', () => {
    const plan = createDefaultPlan()
    const updated = changeBucketColor({
      plan,
      bucketId: 'bucket-travel',
      color: 'orange',
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return

    expect(
      updated.plan.buckets.find((b) => b.id === 'bucket-travel')?.color,
    ).toBe('orange')
    expect(getBucketsTotalCents(updated.plan.buckets)).toBe(1_000_000)
  })

  it('separates expenses and savings, moves buckets between kinds, and preserves projection config', () => {
    let plan = createDefaultPlan()
    expect(getBucketsTotalByKindCents(plan.buckets, 'expense')).toBe(650_000)
    expect(getBucketsTotalByKindCents(plan.buckets, 'savings')).toBe(350_000)

    const withProjection = updateBucketProjection({
      plan,
      bucketId: 'bucket-travel',
      patch: {
        initialBalanceCents: 250_000,
        annualRatePercent: 10.5,
        goalCents: 1_500_000,
      },
    })
    expect(withProjection.ok).toBe(true)
    if (!withProjection.ok) return
    plan = withProjection.plan

    const movedToExpense = changeBucketKind({
      plan,
      bucketId: 'bucket-travel',
      kind: 'expense',
    })
    expect(movedToExpense.ok).toBe(true)
    if (!movedToExpense.ok) return

    const movedBucket = movedToExpense.plan.buckets.find(
      (b) => b.id === 'bucket-travel',
    )
    expect(movedBucket?.kind).toBe('expense')
    // Projection config is preserved non-destructively
    expect(movedBucket?.projection).toEqual({
      initialBalanceCents: 250_000,
      annualRatePercent: 10.5,
      goalCents: 1_500_000,
      goalFormula: null,
    })

    const draggedBack = moveBucketToKind({
      plan: movedToExpense.plan,
      bucketId: 'bucket-travel',
      kind: 'savings',
      targetBucketId: 'bucket-goals',
    })
    expect(draggedBack.ok).toBe(true)
    if (!draggedBack.ok) return
    expect(
      draggedBack.plan.buckets.find((b) => b.id === 'bucket-travel')?.kind,
    ).toBe('savings')
    expect(getBucketsTotalCents(draggedBack.plan.buckets)).toBe(1_000_000)
  })
})

describe('formatting & storage', () => {
  it('formats BRL cleanly without ,00 when whole and with cents otherwise', () => {
    expect(formatBRL(150_000)).toContain('1.500')
    expect(formatBRL(150_000)).not.toContain(',00')
    expect(formatBRL(150_050)).toContain('1.500,50')
  })

  it('parses Brazilian currency inputs and simple arithmetic expressions', () => {
    expect(parseBRLInput('1.500,50')).toBe(150_050)
    expect(parseBRLInput('R$ 3.000')).toBe(300_000)
    expect(parseBRLInput('10000')).toBe(1_000_000)
    expect(parseBRLInput('102+12')).toBe(11_400)
    expect(parseBRLInput('123*3')).toBe(36_900)
    expect(parseBRLInput('1.500,50 + 499,50')).toBe(200_000)
    expect(parseBRLInput('(100 + 50) * 2')).toBe(30_000)
    expect(parseBRLInput('100 + 20 * 3')).toBe(16_000)
    expect(parseBRLInput('1.000 / 4')).toBe(25_000)
    expect(parseBRLInput('100 - 250')).toBeNull()
    expect(parseBRLInput('100 / 0')).toBeNull()
    expect(parseBRLInput('102++')).toBeNull()

    expect(parsePercentInput('10,5 + 1,5')).toBe(12)
    expect(parsePercentInput('50 / 2')).toBe(25)
    expect(parseIntegerInput('12 * 3')).toBe(36)
  })

  it('validates stored plan roundtrip, migrates legacy boolean locked, and rejects unbalanced plans', () => {
    const plan = createDefaultPlan()
    const parsed = parseStoredPlan(JSON.stringify(plan))
    expect(parsed).toEqual(plan)

    // Legacy v1 format with boolean `locked`
    const legacy = {
      incomeSources: plan.incomeSources,
      buckets: plan.buckets.map((b) => ({
        id: b.id,
        name: b.name,
        amountCents: b.amountCents,
        locked: b.lock.kind === 'amount',
        color: b.color,
      })),
    }
    const migrated = parseStoredPlan(JSON.stringify(legacy))
    expect(migrated).toEqual(plan)

    const broken = {
      ...plan,
      buckets: plan.buckets.slice(0, 1),
    }
    expect(parseStoredPlan(JSON.stringify(broken))).toBeNull()
  })
})
