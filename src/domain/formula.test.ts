import { describe, expect, it } from 'vitest'
import {
  changeBucketKind,
  clearBucketFormula,
  getBucketsTotalByKindCents,
  getBucketsTotalCents,
  getTotalIncomeCents,
  removeBucket,
  renameBucket,
  setBucketFormula,
  setBucketGoalFormula,
  toggleBucketLockMode,
  toggleIncomeSource,
  updateBucketAmount,
} from './allocator'
import { createDefaultPlan } from './defaults'
import {
  formatFormulaForDisplay,
  normalizeNameToToken,
  parseFormulaInput,
} from './formula'
import { projectPlanSavings } from './projections'
import { parseStoredPlan } from './storage'

describe('formula parsing and display', () => {
  it('normalizes accented Portuguese names into PascalCase @tokens', () => {
    expect(normalizeNameToToken('Salário principal', 'Renda')).toBe(
      'SalarioPrincipal',
    )
    expect(normalizeNameToToken('Reserva de emergência', 'Caixinha')).toBe(
      'ReservaDeEmergencia',
    )
    expect(normalizeNameToToken('Dia a dia da família', 'Despesa')).toBe(
      'DiaADiaDaFamilia',
    )
  })

  it('persists stable IDs so renaming a referenced bucket updates display automatically', () => {
    const plan = createDefaultPlan()
    const applied = setBucketFormula({
      plan,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return

    const renamed = renameBucket({
      plan: applied.plan,
      bucketId: 'bucket-personal',
      name: 'Gastos pessoais',
    })
    expect(renamed.ok).toBe(true)
    if (!renamed.ok) return

    const leisureBucket = renamed.plan.buckets.find(
      (b) => b.id === 'bucket-leisure',
    )
    expect(leisureBucket?.lock.kind).toBe('formula')
    if (leisureBucket?.lock.kind !== 'formula') return

    expect(
      formatFormulaForDisplay({
        plan: renamed.plan,
        expression: leisureBucket.lock.expression,
      }),
    ).toBe('@GastosPessoais * 1.5')
  })
})

describe('calculated buckets and coupled redistribution', () => {
  it('links Lazer = @GastosLivres * 1.5 and stays balanced across edits and income changes', () => {
    const base = createDefaultPlan()
    const linked = setBucketFormula({
      plan: base,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(linked.ok).toBe(true)
    if (!linked.ok) return

    const totalIncome = getTotalIncomeCents(linked.plan.incomeSources)
    expect(getBucketsTotalCents(linked.plan.buckets)).toBe(totalIncome)

    const personal1 = linked.plan.buckets.find(
      (b) => b.id === 'bucket-personal',
    )
    const leisure1 = linked.plan.buckets.find((b) => b.id === 'bucket-leisure')
    expect(personal1).toBeDefined()
    expect(leisure1).toBeDefined()
    if (!personal1 || !leisure1) return
    expect(
      Math.abs(leisure1.amountCents - Math.round(personal1.amountCents * 1.5)),
    ).toBeLessThanOrEqual(2)

    // Edit GastosLivres directly -> Lazer follows 1.5x automatically
    const editedPersonal = updateBucketAmount({
      plan: linked.plan,
      bucketId: 'bucket-personal',
      targetAmountCents: 120_000,
    })
    expect(editedPersonal.ok).toBe(true)
    if (!editedPersonal.ok) return
    expect(getBucketsTotalCents(editedPersonal.plan.buckets)).toBe(totalIncome)
    const leisure2 = editedPersonal.plan.buckets.find(
      (b) => b.id === 'bucket-leisure',
    )
    expect(leisure2?.amountCents).toBe(180_000)

    // Edit unrelated fixed expense -> GastosLivres and Lazer adjust together preserving 1.5x
    const editedFixed = updateBucketAmount({
      plan: editedPersonal.plan,
      bucketId: 'bucket-fixed',
      targetAmountCents: 400_000,
    })
    expect(editedFixed.ok).toBe(true)
    if (!editedFixed.ok) return
    expect(getBucketsTotalCents(editedFixed.plan.buckets)).toBe(totalIncome)
    const personal3 = editedFixed.plan.buckets.find(
      (b) => b.id === 'bucket-personal',
    )
    const leisure3 = editedFixed.plan.buckets.find(
      (b) => b.id === 'bucket-leisure',
    )
    expect(personal3).toBeDefined()
    expect(leisure3).toBeDefined()
    if (!personal3 || !leisure3) return
    expect(
      Math.abs(leisure3.amountCents - Math.round(personal3.amountCents * 1.5)),
    ).toBeLessThanOrEqual(2)

    // Toggle second income source on -> total grows and formula stays valid
    const toggledIncome = toggleIncomeSource({
      plan: editedFixed.plan,
      incomeSourceId: 'income-extra',
    })
    expect(toggledIncome.ok).toBe(true)
    if (!toggledIncome.ok) return
    expect(getBucketsTotalCents(toggledIncome.plan.buckets)).toBe(
      getTotalIncomeCents(toggledIncome.plan.incomeSources),
    )
    const personal4 = toggledIncome.plan.buckets.find(
      (b) => b.id === 'bucket-personal',
    )
    const leisure4 = toggledIncome.plan.buckets.find(
      (b) => b.id === 'bucket-leisure',
    )
    expect(personal4).toBeDefined()
    expect(leisure4).toBeDefined()
    if (!personal4 || !leisure4) return
    expect(
      Math.abs(leisure4.amountCents - Math.round(personal4.amountCents * 1.5)),
    ).toBeLessThanOrEqual(2)
  })

  it('supports arithmetic with income source reference (@RendaPrincipal * 0.1 + 200)', () => {
    const plan = createDefaultPlan()
    // Renda principal = R$ 10.000 -> 10% + 200 = R$ 1.200 (120_000 cents)
    const applied = setBucketFormula({
      plan,
      bucketId: 'bucket-travel',
      rawInput: '@RendaPrincipal * 0.1 + 200',
    })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return

    const travel = applied.plan.buckets.find((b) => b.id === 'bucket-travel')
    expect(travel?.amountCents).toBe(120_000)
    expect(getBucketsTotalCents(applied.plan.buckets)).toBe(
      getTotalIncomeCents(applied.plan.incomeSources),
    )
  })

  it('blocks direct manual edits and lock toggles on formula buckets until cleared', () => {
    const plan = createDefaultPlan()
    const applied = setBucketFormula({
      plan,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return

    const editRes = updateBucketAmount({
      plan: applied.plan,
      bucketId: 'bucket-leisure',
      targetAmountCents: 200_000,
    })
    expect(editRes.ok).toBe(false)
    if (!editRes.ok) {
      expect(editRes.code).toBe('FORMULA_BUCKET_LOCKED')
    }

    const lockRes = toggleBucketLockMode({
      plan: applied.plan,
      bucketId: 'bucket-leisure',
      mode: 'amount',
    })
    expect(lockRes.ok).toBe(false)
    if (!lockRes.ok) {
      expect(lockRes.code).toBe('FORMULA_BUCKET_LOCKED')
    }

    const cleared = clearBucketFormula({
      plan: applied.plan,
      bucketId: 'bucket-leisure',
    })
    expect(cleared.ok).toBe(true)
    if (!cleared.ok) return
    expect(
      cleared.plan.buckets.find((b) => b.id === 'bucket-leisure')?.lock,
    ).toEqual({ kind: 'none' })
  })

  it('prevents formula chains and own-group references on monthly buckets', () => {
    const plan = createDefaultPlan()
    const linked = setBucketFormula({
      plan,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(linked.ok).toBe(true)
    if (!linked.ok) return

    // Cannot reference a formula bucket
    const chainAttempt = setBucketFormula({
      plan: linked.plan,
      bucketId: 'bucket-travel',
      rawInput: '@Lazer * 2',
    })
    expect(chainAttempt.ok).toBe(false)
    if (!chainAttempt.ok) {
      expect(chainAttempt.code).toBe('INVALID_FORMULA')
    }

    // Cannot convert a bucket that is already referenced by a formula bucket
    const convertReferenced = setBucketFormula({
      plan: linked.plan,
      bucketId: 'bucket-personal',
      rawInput: '@RendaPrincipal * 0.1',
    })
    expect(convertReferenced.ok).toBe(false)
    if (!convertReferenced.ok) {
      expect(convertReferenced.code).toBe('FORMULA_CHAIN_NOT_ALLOWED')
    }

    // Expense cannot reference @Despesas
    const selfGroup = parseFormulaInput({
      plan,
      rawInput: '@Despesas * 0.2',
      scope: {
        kind: 'bucket',
        bucketId: 'bucket-daily',
        bucketKind: 'expense',
      },
    })
    expect(selfGroup.ok).toBe(false)
  })
})

describe('calculated goals and reference detachment', () => {
  it('evaluates @Despesas * 6 dynamically in projections and updates when expenses change', () => {
    const plan = createDefaultPlan()
    const withGoal = setBucketGoalFormula({
      plan,
      bucketId: 'bucket-emergency',
      rawInput: '@Despesas * 6',
    })
    expect(withGoal.ok).toBe(true)
    if (!withGoal.ok) return

    const expenses1 = getBucketsTotalByKindCents(
      withGoal.plan.buckets,
      'expense',
    )
    const proj1 = projectPlanSavings({ plan: withGoal.plan, horizonMonths: 24 })
    const emergency1 = proj1.buckets.find(
      (b) => b.bucketId === 'bucket-emergency',
    )
    expect(emergency1?.effectiveGoalCents).toBe(expenses1 * 6)

    // Increase fixed expense -> expenses total changes -> goal updates automatically
    const updated = updateBucketAmount({
      plan: withGoal.plan,
      bucketId: 'bucket-fixed',
      targetAmountCents: 400_000,
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return

    const expenses2 = getBucketsTotalByKindCents(
      updated.plan.buckets,
      'expense',
    )
    const proj2 = projectPlanSavings({ plan: updated.plan, horizonMonths: 24 })
    const emergency2 = proj2.buckets.find(
      (b) => b.bucketId === 'bucket-emergency',
    )
    expect(emergency2?.effectiveGoalCents).toBe(expenses2 * 6)
  })

  it('detaches dependent bucket and goal formulas when a referenced bucket is removed', () => {
    let plan = createDefaultPlan()
    const r1 = setBucketFormula({
      plan,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(r1.ok).toBe(true)
    if (!r1.ok) return
    plan = r1.plan

    const r2 = setBucketGoalFormula({
      plan,
      bucketId: 'bucket-travel',
      rawInput: '@GastosLivres * 10',
    })
    expect(r2.ok).toBe(true)
    if (!r2.ok) return
    plan = r2.plan

    const lastLeisureAmount =
      plan.buckets.find((b) => b.id === 'bucket-leisure')?.amountCents ?? 0
    const lastPersonalAmount =
      plan.buckets.find((b) => b.id === 'bucket-personal')?.amountCents ?? 0

    const removed = removeBucket({
      plan,
      bucketId: 'bucket-personal',
    })
    expect(removed.ok).toBe(true)
    if (!removed.ok) return

    const leisureAfter = removed.plan.buckets.find(
      (b) => b.id === 'bucket-leisure',
    )
    expect(leisureAfter?.lock).toEqual({ kind: 'amount' })
    expect(leisureAfter?.amountCents).toBe(lastLeisureAmount)

    const travelAfter = removed.plan.buckets.find(
      (b) => b.id === 'bucket-travel',
    )
    expect(travelAfter?.projection.goalFormula).toBeNull()
    expect(travelAfter?.projection.goalCents).toBe(lastPersonalAmount * 10)
    expect(getBucketsTotalCents(removed.plan.buckets)).toBe(
      getTotalIncomeCents(removed.plan.incomeSources),
    )
  })

  it('detaches a savings formula referencing @Despesas if moved to expense group', () => {
    const plan = createDefaultPlan()
    const linked = setBucketFormula({
      plan,
      bucketId: 'bucket-travel',
      rawInput: '@Despesas * 0.1',
    })
    expect(linked.ok).toBe(true)
    if (!linked.ok) return

    const travelBefore = linked.plan.buckets.find(
      (b) => b.id === 'bucket-travel',
    )
    expect(travelBefore?.lock.kind).toBe('formula')

    const moved = changeBucketKind({
      plan: linked.plan,
      bucketId: 'bucket-travel',
      kind: 'expense',
    })
    expect(moved.ok).toBe(true)
    if (!moved.ok) return

    const travelAfter = moved.plan.buckets.find((b) => b.id === 'bucket-travel')
    expect(travelAfter?.kind).toBe('expense')
    expect(travelAfter?.lock).toEqual({ kind: 'amount' })
    expect(travelAfter?.amountCents).toBe(travelBefore?.amountCents)
  })

  it('round-trips formula locks and goal formulas through storage serialization', () => {
    let plan = createDefaultPlan()
    const r1 = setBucketFormula({
      plan,
      bucketId: 'bucket-leisure',
      rawInput: '@GastosLivres * 1.5',
    })
    expect(r1.ok).toBe(true)
    if (!r1.ok) return
    plan = r1.plan

    const r2 = setBucketGoalFormula({
      plan,
      bucketId: 'bucket-emergency',
      rawInput: '@Despesas * 6',
    })
    expect(r2.ok).toBe(true)
    if (!r2.ok) return
    plan = r2.plan

    const restored = parseStoredPlan(JSON.stringify(plan))
    expect(restored).not.toBeNull()
    expect(
      restored?.buckets.find((b) => b.id === 'bucket-leisure')?.lock,
    ).toEqual({
      kind: 'formula',
      expression: '{{bucket:bucket-personal}} * 1.5',
    })
    expect(
      restored?.buckets.find((b) => b.id === 'bucket-emergency')?.projection
        .goalFormula,
    ).toBe('{{total:expenses}} * 6')
  })
})
