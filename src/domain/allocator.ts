import {
  BUCKET_COLORS,
  type AllocationPlan,
  type AllocationResult,
  type Bucket,
  type BucketBounds,
  type BucketColor,
  type BucketKind,
  type BucketLock,
  type IncomeSource,
  type SavingsProjection,
} from './types'
import {
  TOTAL_EXPENSES_KEY,
  TOTAL_SAVINGS_KEY,
  evaluateFormulaCents,
  extractFormulaReferenceKeys,
  findBucketsReferencingBucket,
  makeBucketRefKey,
  makeIncomeRefKey,
  parseFormulaInput,
  resolveEffectiveGoalCents,
  validateBucketFormulaReferences,
} from './formula'
import { formatBRL } from './format'
import { createDefaultSavingsProjection } from './projections'

export function isBucketLocked(bucket: Bucket): boolean {
  return bucket.lock.kind !== 'none'
}

export function getTotalIncomeCents(
  incomeSources: readonly IncomeSource[],
): number {
  return incomeSources.reduce(
    (sum, source) => (source.active ? sum + source.amountCents : sum),
    0,
  )
}

export function getBucketsTotalCents(buckets: readonly Bucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucket.amountCents, 0)
}

export function getBucketsTotalByKindCents(
  buckets: readonly Bucket[],
  kind: BucketKind,
): number {
  return buckets.reduce(
    (sum, bucket) => (bucket.kind === kind ? sum + bucket.amountCents : sum),
    0,
  )
}

export function getLockedSumCents(
  buckets: readonly Bucket[],
  excludeBucketId?: string,
): number {
  return buckets.reduce((sum, bucket) => {
    if (bucket.id === excludeBucketId || !isBucketLocked(bucket)) {
      return sum
    }
    return sum + bucket.amountCents
  }, 0)
}

function hasFormulaBuckets(buckets: readonly Bucket[]): boolean {
  return buckets.some((bucket) => bucket.lock.kind === 'formula')
}

interface SolveAllocationParams {
  readonly incomeSources: readonly IncomeSource[]
  readonly buckets: readonly Bucket[]
  readonly fixedOverrides: ReadonlyMap<string, number>
  readonly unlockedIds: readonly string[]
  readonly baselineWeights: ReadonlyMap<string, number>
}

type SolveAllocationResult =
  | {
      readonly ok: true
      readonly amounts: ReadonlyMap<string, number>
    }
  | {
      readonly ok: false
      readonly code:
        | 'NO_UNLOCKED_BUCKETS'
        | 'INCOME_BELOW_LOCKED_SUM'
        | 'INVALID_FORMULA'
      readonly message: string
    }

function solveAllocation(params: SolveAllocationParams): SolveAllocationResult {
  const { incomeSources, buckets, fixedOverrides, unlockedIds, baselineWeights } =
    params
  const totalIncomeCents = getTotalIncomeCents(incomeSources)
  const unlockedIdSet = new Set(unlockedIds)
  const unlockedBuckets = unlockedIds
    .map((id) => buckets.find((bucket) => bucket.id === id))
    .filter((bucket): bucket is Bucket => bucket !== undefined)
  const weights = unlockedBuckets.map(
    (bucket) => baselineWeights.get(bucket.id) ?? bucket.amountCents,
  )

  const formulaBuckets = buckets.filter(
    (bucket) =>
      bucket.lock.kind === 'formula' && !fixedOverrides.has(bucket.id),
  )

  const pass1Formulas: Bucket[] = []
  const pass2Formulas: Bucket[] = []
  for (const bucket of formulaBuckets) {
    if (bucket.lock.kind !== 'formula') {
      continue
    }
    const keys = extractFormulaReferenceKeys(bucket.lock.expression)
    const usesGroupTotal =
      keys.includes(TOTAL_EXPENSES_KEY) || keys.includes(TOTAL_SAVINGS_KEY)
    if (usesGroupTotal) {
      pass2Formulas.push(bucket)
    } else {
      pass1Formulas.push(bucket)
    }
  }

  const orderedFormulas = [...pass1Formulas, ...pass2Formulas]
  const tempPlan: AllocationPlan = { incomeSources, buckets }

  const evaluateForPool = (
    poolCents: number,
  ):
    | {
        readonly ok: true
        readonly amounts: Map<string, number>
        readonly totalAllocated: number
      }
    | { readonly ok: false } => {
    const amounts = new Map<string, number>(fixedOverrides)
    const distributed = distributeLargestRemainder(poolCents, weights)
    unlockedBuckets.forEach((bucket, index) => {
      amounts.set(bucket.id, distributed[index] ?? 0)
    })

    for (const bucket of orderedFormulas) {
      if (bucket.lock.kind !== 'formula') {
        continue
      }
      const evaluated = evaluateFormulaCents({
        expression: bucket.lock.expression,
        plan: tempPlan,
        bucketAmountsOverride: amounts,
      })
      if (evaluated === null) {
        return { ok: false }
      }
      amounts.set(bucket.id, evaluated)
    }

    let totalAllocated = 0
    for (const bucket of buckets) {
      totalAllocated += amounts.get(bucket.id) ?? bucket.amountCents
    }
    return { ok: true, amounts, totalAllocated }
  }

  if (unlockedBuckets.length === 0) {
    const eval0 = evaluateForPool(0)
    if (!eval0.ok) {
      return {
        ok: false,
        code: 'INVALID_FORMULA',
        message: 'Uma fórmula resultou em um valor inválido ou negativo.',
      }
    }
    if (eval0.totalAllocated === totalIncomeCents) {
      return { ok: true, amounts: eval0.amounts }
    }
    return {
      ok: false,
      code: 'NO_UNLOCKED_BUCKETS',
      message:
        'Todas as outras caixinhas estão bloqueadas ou calculadas. Desbloqueie ao menos uma para redistribuir a diferença.',
    }
  }

  let fixedSum = 0
  for (const value of fixedOverrides.values()) {
    fixedSum += value
  }

  const unlockedHasExpense = unlockedBuckets.some(
    (bucket) => bucket.kind === 'expense',
  )
  const unlockedHasSavings = unlockedBuckets.some(
    (bucket) => bucket.kind === 'savings',
  )
  const referencedUnlockedIds = new Set<string>()
  let formulasDependOnUnlocked = false

  for (const bucket of orderedFormulas) {
    if (bucket.lock.kind !== 'formula') {
      continue
    }
    const keys = extractFormulaReferenceKeys(bucket.lock.expression)
    for (const key of keys) {
      if (key === TOTAL_EXPENSES_KEY && unlockedHasExpense) {
        formulasDependOnUnlocked = true
        for (const u of unlockedBuckets) {
          if (u.kind === 'expense') {
            referencedUnlockedIds.add(u.id)
          }
        }
      } else if (key === TOTAL_SAVINGS_KEY && unlockedHasSavings) {
        formulasDependOnUnlocked = true
        for (const u of unlockedBuckets) {
          if (u.kind === 'savings') {
            referencedUnlockedIds.add(u.id)
          }
        }
      } else if (key.startsWith('bucket:')) {
        const refId = key.slice('bucket:'.length)
        if (unlockedIdSet.has(refId)) {
          formulasDependOnUnlocked = true
          referencedUnlockedIds.add(refId)
        }
      }
    }
  }

  if (!formulasDependOnUnlocked) {
    const eval0 = evaluateForPool(0)
    if (!eval0.ok) {
      return {
        ok: false,
        code: 'INVALID_FORMULA',
        message: 'Uma fórmula resultou em um valor inválido ou negativo.',
      }
    }
    const lockedAndFormulaSum = eval0.totalAllocated
    if (lockedAndFormulaSum > totalIncomeCents) {
      return {
        ok: false,
        code: 'INCOME_BELOW_LOCKED_SUM',
        message: `As entradas bloqueadas e calculadas exigem ${formatBRL(lockedAndFormulaSum)}, acima da renda de ${formatBRL(totalIncomeCents)}.`,
      }
    }
    const remaining = totalIncomeCents - lockedAndFormulaSum
    const finalEval = evaluateForPool(remaining)
    if (!finalEval.ok) {
      return {
        ok: false,
        code: 'INVALID_FORMULA',
        message: 'Uma fórmula resultou em um valor inválido ou negativo.',
      }
    }
    return { ok: true, amounts: finalEval.amounts }
  }

  const maxR = totalIncomeCents - fixedSum
  if (maxR < 0) {
    return {
      ok: false,
      code: 'INCOME_BELOW_LOCKED_SUM',
      message: `As entradas bloqueadas exigem ${formatBRL(fixedSum)}, acima da renda de ${formatBRL(totalIncomeCents)}.`,
    }
  }

  const eval0 = evaluateForPool(0)
  if (!eval0.ok) {
    return {
      ok: false,
      code: 'INVALID_FORMULA',
      message: 'Uma fórmula resultou em um valor inválido ou negativo.',
    }
  }
  if (eval0.totalAllocated > totalIncomeCents) {
    return {
      ok: false,
      code: 'INCOME_BELOW_LOCKED_SUM',
      message: `As entradas bloqueadas e calculadas exigem ${formatBRL(eval0.totalAllocated)}, acima da renda de ${formatBRL(totalIncomeCents)}.`,
    }
  }

  let lo = 0
  let hi = maxR
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2)
    const res = evaluateForPool(mid)
    if (!res.ok || res.totalAllocated > totalIncomeCents) {
      hi = mid - 1
    } else {
      lo = mid
    }
  }

  const best = evaluateForPool(lo)
  if (!best.ok) {
    return {
      ok: false,
      code: 'INVALID_FORMULA',
      message: 'Uma fórmula resultou em um valor inválido ou negativo.',
    }
  }

  const residual = totalIncomeCents - best.totalAllocated
  if (residual === 0) {
    return { ok: true, amounts: best.amounts }
  }

  if (residual > 0) {
    const unreferencedUnlocked = unlockedBuckets.filter(
      (bucket) => !referencedUnlockedIds.has(bucket.id),
    )
    const absorbTarget = unreferencedUnlocked[0] ?? orderedFormulas[0]
    if (absorbTarget !== undefined) {
      const current = best.amounts.get(absorbTarget.id) ?? 0
      best.amounts.set(absorbTarget.id, current + residual)
      return { ok: true, amounts: best.amounts }
    }
  }

  return {
    ok: false,
    code: 'INCOME_BELOW_LOCKED_SUM',
    message:
      'Não foi possível equilibrar as fórmulas dentro da renda disponível.',
  }
}

export function getBucketBounds(
  plan: AllocationPlan,
  bucketId: string,
): BucketBounds {
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target || target.lock.kind === 'formula') {
    return {
      minCents: target?.amountCents ?? 0,
      maxCents: target?.amountCents ?? 0,
      canChange: false,
    }
  }

  const otherUnlocked = plan.buckets.filter(
    (bucket) => bucket.id !== bucketId && !isBucketLocked(bucket),
  )
  if (otherUnlocked.length === 0) {
    return {
      minCents: target.amountCents,
      maxCents: target.amountCents,
      canChange: false,
    }
  }

  if (!hasFormulaBuckets(plan.buckets)) {
    const otherUnlockedSum = otherUnlocked.reduce(
      (sum, bucket) => sum + bucket.amountCents,
      0,
    )
    return {
      minCents: 0,
      maxCents: target.amountCents + otherUnlockedSum,
      canChange: true,
    }
  }

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)
  const baseFixed = new Map<string, number>()
  for (const bucket of plan.buckets) {
    if (
      bucket.id !== bucketId &&
      (bucket.lock.kind === 'amount' || bucket.lock.kind === 'percent')
    ) {
      baseFixed.set(bucket.id, bucket.amountCents)
    }
  }
  const unlockedIds = otherUnlocked.map((bucket) => bucket.id)
  const baselineWeights = new Map(
    otherUnlocked.map((bucket) => [bucket.id, bucket.amountCents]),
  )

  const canReach = (candidateCents: number): boolean => {
    const fixed = new Map(baseFixed)
    fixed.set(bucketId, candidateCents)
    const solved = solveAllocation({
      incomeSources: plan.incomeSources,
      buckets: plan.buckets,
      fixedOverrides: fixed,
      unlockedIds,
      baselineWeights,
    })
    return solved.ok
  }

  let lo = target.amountCents
  let hi = totalIncomeCents
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2)
    if (canReach(mid)) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }

  return {
    minCents: 0,
    maxCents: lo,
    canChange: true,
  }
}

export function distributeLargestRemainder(
  totalCents: number,
  weights: readonly number[],
): readonly number[] {
  if (weights.length === 0) {
    return []
  }

  const safeTotal = Math.max(0, Math.round(totalCents))
  const weightSum = weights.reduce((sum, w) => sum + Math.max(0, w), 0)
  const effectiveWeights =
    weightSum === 0 ? weights.map(() => 1) : weights.map((w) => Math.max(0, w))
  const effectiveSum = weightSum === 0 ? weights.length : weightSum

  const entries = effectiveWeights.map((weight, index) => {
    const exact = (safeTotal * weight) / effectiveSum
    const floor = Math.floor(exact)
    return {
      index,
      floor,
      fraction: exact - floor,
    }
  })

  const floorSum = entries.reduce((sum, entry) => sum + entry.floor, 0)
  const remainder = safeTotal - floorSum

  const sortedByFraction = [...entries].sort((a, b) => {
    if (b.fraction !== a.fraction) {
      return b.fraction - a.fraction
    }
    return a.index - b.index
  })

  const allocations = entries.map((entry) => entry.floor)
  for (let i = 0; i < remainder; i += 1) {
    const winner = sortedByFraction[i]
    if (winner !== undefined) {
      const current = allocations[winner.index]
      if (current !== undefined) {
        allocations[winner.index] = current + 1
      }
    }
  }

  return allocations
}

function updateBucketAmountInternal(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly targetAmountCents: number
  readonly explicitPercent?: number
}): AllocationResult {
  const { plan, bucketId, targetAmountCents, explicitPercent } = params
  if (targetAmountCents < 0 || !Number.isFinite(targetAmountCents)) {
    return {
      ok: false,
      code: 'NEGATIVE_AMOUNT',
      message: 'O valor da caixinha não pode ser negativo.',
    }
  }

  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  if (target.lock.kind === 'formula') {
    return {
      ok: false,
      code: 'FORMULA_BUCKET_LOCKED',
      message:
        'Esta entrada usa valor calculado. Edite a fórmula ou converta para valor manual pelo menu.',
    }
  }

  const otherUnlocked = plan.buckets.filter(
    (bucket) => bucket.id !== bucketId && !isBucketLocked(bucket),
  )

  const roundedTarget = Math.round(targetAmountCents)
  if (otherUnlocked.length === 0) {
    if (roundedTarget === target.amountCents) {
      return { ok: true, plan }
    }
    return {
      ok: false,
      code: 'NO_UNLOCKED_BUCKETS',
      message:
        'Todas as outras caixinhas estão bloqueadas. Desbloqueie ao menos uma para redistribuir a diferença.',
    }
  }

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)

  if (hasFormulaBuckets(plan.buckets)) {
    const bounds = getBucketBounds(plan, bucketId)
    const clampedTarget = Math.max(0, Math.min(roundedTarget, bounds.maxCents))

    const fixedOverrides = new Map<string, number>()
    fixedOverrides.set(bucketId, clampedTarget)
    for (const bucket of plan.buckets) {
      if (
        bucket.id !== bucketId &&
        (bucket.lock.kind === 'amount' || bucket.lock.kind === 'percent')
      ) {
        fixedOverrides.set(bucket.id, bucket.amountCents)
      }
    }

    const solved = solveAllocation({
      incomeSources: plan.incomeSources,
      buckets: plan.buckets,
      fixedOverrides,
      unlockedIds: otherUnlocked.map((bucket) => bucket.id),
      baselineWeights: new Map(
        otherUnlocked.map((bucket) => [bucket.id, bucket.amountCents]),
      ),
    })

    if (!solved.ok) {
      return solved
    }

    const nextTargetLock: BucketLock =
      target.lock.kind === 'percent'
        ? {
            kind: 'percent',
            percent:
              explicitPercent !== undefined && clampedTarget === roundedTarget
                ? explicitPercent
                : totalIncomeCents > 0
                  ? (clampedTarget / totalIncomeCents) * 100
                  : 0,
          }
        : target.lock

    return {
      ok: true,
      plan: {
        ...plan,
        buckets: plan.buckets.map((bucket) => {
          const nextAmount = solved.amounts.get(bucket.id) ?? bucket.amountCents
          if (bucket.id === bucketId) {
            return { ...bucket, amountCents: nextAmount, lock: nextTargetLock }
          }
          return { ...bucket, amountCents: nextAmount }
        }),
      },
    }
  }

  const otherUnlockedSum = otherUnlocked.reduce(
    (sum, bucket) => sum + bucket.amountCents,
    0,
  )
  const maxAllowed = target.amountCents + otherUnlockedSum
  const clampedTarget = Math.max(0, Math.min(roundedTarget, maxAllowed))
  const remainingForOthers = maxAllowed - clampedTarget

  const redistributed = distributeLargestRemainder(
    remainingForOthers,
    otherUnlocked.map((bucket) => bucket.amountCents),
  )

  const nextTargetLock: BucketLock =
    target.lock.kind === 'percent'
      ? {
          kind: 'percent',
          percent:
            explicitPercent !== undefined && clampedTarget === roundedTarget
              ? explicitPercent
              : totalIncomeCents > 0
                ? (clampedTarget / totalIncomeCents) * 100
                : 0,
        }
      : target.lock

  const amountById = new Map<string, number>()
  amountById.set(bucketId, clampedTarget)
  otherUnlocked.forEach((bucket, index) => {
    const nextAmount = redistributed[index]
    if (nextAmount !== undefined) {
      amountById.set(bucket.id, nextAmount)
    }
  })

  const nextBuckets = plan.buckets.map((bucket) => {
    const nextAmount = amountById.get(bucket.id)
    if (nextAmount === undefined) {
      return bucket
    }
    if (bucket.id === bucketId) {
      return { ...bucket, amountCents: nextAmount, lock: nextTargetLock }
    }
    return { ...bucket, amountCents: nextAmount }
  })

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: nextBuckets,
    },
  }
}

export function updateBucketAmount(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly targetAmountCents: number
}): AllocationResult {
  return updateBucketAmountInternal(params)
}

export function updateBucketPercent(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly targetPercent: number
}): AllocationResult {
  const { plan, bucketId, targetPercent } = params
  if (targetPercent < 0 || !Number.isFinite(targetPercent)) {
    return {
      ok: false,
      code: 'NEGATIVE_AMOUNT',
      message: 'O percentual não pode ser negativo.',
    }
  }
  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)
  const targetAmountCents = Math.round((targetPercent / 100) * totalIncomeCents)
  return updateBucketAmountInternal({
    plan,
    bucketId,
    targetAmountCents,
    explicitPercent: targetPercent,
  })
}

export function toggleBucketLockMode(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly mode: 'amount' | 'percent'
}): AllocationResult {
  const { plan, bucketId, mode } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  if (target.lock.kind === 'formula') {
    return {
      ok: false,
      code: 'FORMULA_BUCKET_LOCKED',
      message:
        'Esta entrada usa valor calculado. Converta para valor manual pelo menu antes de alterar a trava.',
    }
  }

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)

  let nextLock: BucketLock
  if (target.lock.kind === mode) {
    nextLock = { kind: 'none' }
  } else if (mode === 'amount') {
    nextLock = { kind: 'amount' }
  } else {
    const percent =
      totalIncomeCents > 0 ? (target.amountCents / totalIncomeCents) * 100 : 0
    nextLock = { kind: 'percent', percent }
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: plan.buckets.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, lock: nextLock } : bucket,
      ),
    },
  }
}

export function renameBucket(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly name: string
}): AllocationResult {
  const { plan, bucketId, name } = params
  const exists = plan.buckets.some((bucket) => bucket.id === bucketId)
  if (!exists) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: plan.buckets.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, name } : bucket,
      ),
    },
  }
}

export function changeBucketColor(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly color: BucketColor
}): AllocationResult {
  const { plan, bucketId, color } = params
  const exists = plan.buckets.some((bucket) => bucket.id === bucketId)
  if (!exists) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: plan.buckets.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, color } : bucket,
      ),
    },
  }
}

function pickNextBucketColor(buckets: readonly Bucket[]): BucketColor {
  const usedCounts = new Map<BucketColor, number>()
  for (const color of BUCKET_COLORS) {
    usedCounts.set(color, 0)
  }
  for (const bucket of buckets) {
    usedCounts.set(bucket.color, (usedCounts.get(bucket.color) ?? 0) + 1)
  }
  let bestColor: BucketColor = BUCKET_COLORS[0]
  let bestCount = Number.POSITIVE_INFINITY
  for (const color of BUCKET_COLORS) {
    const count = usedCounts.get(color) ?? 0
    if (count < bestCount) {
      bestCount = count
      bestColor = color
    }
  }
  return bestColor
}

export function addBucket(params: {
  readonly plan: AllocationPlan
  readonly name: string
  readonly kind?: BucketKind
  readonly id?: string
}): AllocationResult {
  const { plan, name, kind = 'savings', id } = params
  const fallbackName = kind === 'expense' ? 'Nova despesa' : 'Nova caixinha'
  const nextBucket: Bucket = {
    id: id ?? `bucket-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() === '' ? fallbackName : name.trim(),
    kind,
    amountCents: 0,
    lock: { kind: 'none' },
    color: pickNextBucketColor(plan.buckets),
    projection: createDefaultSavingsProjection(),
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: [...plan.buckets, nextBucket],
    },
  }
}

export function setBucketFormula(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly rawInput: string
}): AllocationResult {
  const { plan, bucketId, rawInput } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Item não encontrado.',
    }
  }

  const dependents = findBucketsReferencingBucket(plan.buckets, bucketId)
  if (dependents.length > 0) {
    const names = dependents.map((bucket) => `"${bucket.name}"`).join(', ')
    return {
      ok: false,
      code: 'FORMULA_CHAIN_NOT_ALLOWED',
      message: `Não é possível converter "${target.name}" em valor calculado porque ${names} já depende dela.`,
    }
  }

  const parsed = parseFormulaInput({
    plan,
    rawInput,
    scope: {
      kind: 'bucket',
      bucketId: target.id,
      bucketKind: target.kind,
    },
  })
  if (!parsed.ok) {
    return {
      ok: false,
      code: 'INVALID_FORMULA',
      message: parsed.message,
    }
  }

  const nextBucketsWithFormula = plan.buckets.map((bucket) =>
    bucket.id === bucketId
      ? {
          ...bucket,
          lock: { kind: 'formula', expression: parsed.expression } as const,
        }
      : bucket,
  )

  const fixedOverrides = new Map<string, number>()
  const unlockedIds: string[] = []
  const baselineWeights = new Map<string, number>()
  for (const bucket of nextBucketsWithFormula) {
    if (bucket.lock.kind === 'amount' || bucket.lock.kind === 'percent') {
      fixedOverrides.set(bucket.id, bucket.amountCents)
    } else if (bucket.lock.kind === 'none') {
      unlockedIds.push(bucket.id)
      baselineWeights.set(bucket.id, bucket.amountCents)
    }
  }

  const solved = solveAllocation({
    incomeSources: plan.incomeSources,
    buckets: nextBucketsWithFormula,
    fixedOverrides,
    unlockedIds,
    baselineWeights,
  })
  if (!solved.ok) {
    return solved
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: nextBucketsWithFormula.map((bucket) => ({
        ...bucket,
        amountCents: solved.amounts.get(bucket.id) ?? bucket.amountCents,
      })),
    },
  }
}

export function clearBucketFormula(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
}): AllocationResult {
  const { plan, bucketId } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Item não encontrado.',
    }
  }
  if (target.lock.kind !== 'formula') {
    return { ok: true, plan }
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: plan.buckets.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, lock: { kind: 'none' } } : bucket,
      ),
    },
  }
}

function reconcileAfterBucketKindChange(
  plan: AllocationPlan,
  candidateBuckets: readonly Bucket[],
): AllocationResult {
  const candidatePlan: AllocationPlan = {
    incomeSources: plan.incomeSources,
    buckets: candidateBuckets,
  }

  // Detach any formula bucket that became invalid (e.g. self-group reference or cross-group cycle)
  const sanitizedBuckets = candidateBuckets.map((bucket) => {
    if (bucket.lock.kind !== 'formula') {
      return bucket
    }
    const isValid = validateBucketFormulaReferences({
      plan: candidatePlan,
      bucketId: bucket.id,
      bucketKind: bucket.kind,
      expression: bucket.lock.expression,
    })
    if (isValid) {
      return bucket
    }
    return { ...bucket, lock: { kind: 'amount' as const } }
  })

  if (!hasFormulaBuckets(sanitizedBuckets)) {
    return {
      ok: true,
      plan: {
        ...plan,
        buckets: sanitizedBuckets,
      },
    }
  }

  const fixedOverrides = new Map<string, number>()
  const unlockedIds: string[] = []
  const baselineWeights = new Map<string, number>()
  for (const bucket of sanitizedBuckets) {
    if (bucket.lock.kind === 'amount' || bucket.lock.kind === 'percent') {
      fixedOverrides.set(bucket.id, bucket.amountCents)
    } else if (bucket.lock.kind === 'none') {
      unlockedIds.push(bucket.id)
      baselineWeights.set(bucket.id, bucket.amountCents)
    }
  }

  const solved = solveAllocation({
    incomeSources: plan.incomeSources,
    buckets: sanitizedBuckets,
    fixedOverrides,
    unlockedIds,
    baselineWeights,
  })
  if (!solved.ok) {
    return solved
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: sanitizedBuckets.map((bucket) => ({
        ...bucket,
        amountCents: solved.amounts.get(bucket.id) ?? bucket.amountCents,
      })),
    },
  }
}

export function changeBucketKind(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly kind: BucketKind
}): AllocationResult {
  const { plan, bucketId, kind } = params
  const exists = plan.buckets.some((bucket) => bucket.id === bucketId)
  if (!exists) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Item não encontrado.',
    }
  }

  const nextBuckets = plan.buckets.map((bucket) =>
    bucket.id === bucketId ? { ...bucket, kind } : bucket,
  )
  return reconcileAfterBucketKindChange(plan, nextBuckets)
}

export function moveBucketToKind(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly kind: BucketKind
  readonly targetBucketId?: string
}): AllocationResult {
  const { plan, bucketId, kind, targetBucketId } = params
  const fromIndex = plan.buckets.findIndex((bucket) => bucket.id === bucketId)
  if (fromIndex === -1) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Item não encontrado.',
    }
  }

  const source = plan.buckets[fromIndex]
  if (source === undefined) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Item não encontrado.',
    }
  }

  const updatedBucket: Bucket = { ...source, kind }
  const withoutSource = plan.buckets.filter((bucket) => bucket.id !== bucketId)

  if (targetBucketId !== undefined && targetBucketId !== bucketId) {
    const targetIndex = plan.buckets.findIndex(
      (bucket) => bucket.id === targetBucketId,
    )
    if (targetIndex !== -1) {
      const next = [...plan.buckets]
      next.splice(fromIndex, 1)
      next.splice(targetIndex, 0, updatedBucket)
      return reconcileAfterBucketKindChange(plan, next)
    }
  }

  return reconcileAfterBucketKindChange(plan, [...withoutSource, updatedBucket])
}

export function updateBucketProjection(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly patch: Partial<SavingsProjection>
}): AllocationResult {
  const { plan, bucketId, patch } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  const nextInitialBalanceCents =
    patch.initialBalanceCents !== undefined
      ? patch.initialBalanceCents
      : target.projection.initialBalanceCents
  const nextAnnualRatePercent =
    patch.annualRatePercent !== undefined
      ? patch.annualRatePercent
      : target.projection.annualRatePercent
  const nextGoalCents =
    patch.goalCents !== undefined ? patch.goalCents : target.projection.goalCents
  const nextGoalFormula =
    patch.goalFormula !== undefined
      ? patch.goalFormula
      : patch.goalCents !== undefined
        ? null
        : target.projection.goalFormula

  if (
    !Number.isFinite(nextInitialBalanceCents) ||
    nextInitialBalanceCents < 0 ||
    !Number.isFinite(nextAnnualRatePercent) ||
    nextAnnualRatePercent < 0 ||
    (nextGoalCents !== null &&
      (!Number.isFinite(nextGoalCents) || nextGoalCents < 0))
  ) {
    return {
      ok: false,
      code: 'NEGATIVE_AMOUNT',
      message: 'Os valores da projeção não podem ser negativos.',
    }
  }

  const nextProjection: SavingsProjection = {
    initialBalanceCents: Math.round(nextInitialBalanceCents),
    annualRatePercent: nextAnnualRatePercent,
    goalCents:
      nextGoalFormula !== null
        ? null
        : nextGoalCents === null
          ? null
          : Math.round(nextGoalCents),
    goalFormula: nextGoalFormula,
  }

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: plan.buckets.map((bucket) =>
        bucket.id === bucketId
          ? { ...bucket, projection: nextProjection }
          : bucket,
      ),
    },
  }
}

export function setBucketGoalFormula(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly rawInput: string
}): AllocationResult {
  const { plan, bucketId, rawInput } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  const parsed = parseFormulaInput({
    plan,
    rawInput,
    scope: { kind: 'goal' },
  })
  if (!parsed.ok) {
    return {
      ok: false,
      code: 'INVALID_FORMULA',
      message: parsed.message,
    }
  }

  const evaluated = evaluateFormulaCents({
    expression: parsed.expression,
    plan,
  })
  if (evaluated === null) {
    return {
      ok: false,
      code: 'INVALID_FORMULA',
      message: 'A fórmula da meta resultou em um valor inválido ou negativo.',
    }
  }

  return updateBucketProjection({
    plan,
    bucketId,
    patch: {
      goalCents: null,
      goalFormula: parsed.expression,
    },
  })
}

function detachDeletedReference(
  plan: AllocationPlan,
  deletedRefKey: string,
): readonly Bucket[] {
  return plan.buckets.map((bucket) => {
    let nextLock = bucket.lock
    if (
      bucket.lock.kind === 'formula' &&
      extractFormulaReferenceKeys(bucket.lock.expression).includes(deletedRefKey)
    ) {
      nextLock = { kind: 'amount' }
    }

    let nextProjection = bucket.projection
    if (
      bucket.projection.goalFormula !== null &&
      extractFormulaReferenceKeys(bucket.projection.goalFormula).includes(
        deletedRefKey,
      )
    ) {
      const resolved = resolveEffectiveGoalCents({ plan, bucket })
      nextProjection = {
        ...bucket.projection,
        goalCents: resolved !== null && resolved > 0 ? resolved : null,
        goalFormula: null,
      }
    }

    if (nextLock === bucket.lock && nextProjection === bucket.projection) {
      return bucket
    }
    return {
      ...bucket,
      lock: nextLock,
      projection: nextProjection,
    }
  })
}

export function removeBucket(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
}): AllocationResult {
  const { plan, bucketId } = params
  const target = plan.buckets.find((bucket) => bucket.id === bucketId)
  if (!target) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }

  const detachedBuckets = detachDeletedReference(
    plan,
    makeBucketRefKey(bucketId),
  )
  const remainingBuckets = detachedBuckets.filter(
    (bucket) => bucket.id !== bucketId,
  )

  if (target.amountCents === 0 && !hasFormulaBuckets(remainingBuckets)) {
    return {
      ok: true,
      plan: {
        ...plan,
        buckets: remainingBuckets,
      },
    }
  }

  const otherUnlocked = remainingBuckets.filter(
    (bucket) => !isBucketLocked(bucket),
  )
  if (otherUnlocked.length === 0 && target.amountCents > 0) {
    return {
      ok: false,
      code: 'CANNOT_REMOVE_LAST_UNLOCKED_WITH_BALANCE',
      message:
        'Desbloqueie ao menos outra caixinha para absorver o saldo antes de remover esta.',
    }
  }

  if (hasFormulaBuckets(remainingBuckets)) {
    const fixedOverrides = new Map<string, number>()
    const baselineWeights = new Map<string, number>()
    for (const bucket of remainingBuckets) {
      if (bucket.lock.kind === 'amount' || bucket.lock.kind === 'percent') {
        fixedOverrides.set(bucket.id, bucket.amountCents)
      } else if (bucket.lock.kind === 'none') {
        baselineWeights.set(bucket.id, bucket.amountCents)
      }
    }

    const solved = solveAllocation({
      incomeSources: plan.incomeSources,
      buckets: remainingBuckets,
      fixedOverrides,
      unlockedIds: otherUnlocked.map((bucket) => bucket.id),
      baselineWeights,
    })
    if (!solved.ok) {
      return solved
    }

    return {
      ok: true,
      plan: {
        ...plan,
        buckets: remainingBuckets.map((bucket) => ({
          ...bucket,
          amountCents: solved.amounts.get(bucket.id) ?? bucket.amountCents,
        })),
      },
    }
  }

  const otherUnlockedSum = otherUnlocked.reduce(
    (sum, bucket) => sum + bucket.amountCents,
    0,
  )
  const newPoolTotal = otherUnlockedSum + target.amountCents
  const redistributed = distributeLargestRemainder(
    newPoolTotal,
    otherUnlocked.map((bucket) => bucket.amountCents),
  )

  const amountById = new Map<string, number>()
  otherUnlocked.forEach((bucket, index) => {
    const nextAmount = redistributed[index]
    if (nextAmount !== undefined) {
      amountById.set(bucket.id, nextAmount)
    }
  })

  return {
    ok: true,
    plan: {
      ...plan,
      buckets: remainingBuckets.map((bucket) => {
        const nextAmount = amountById.get(bucket.id)
        if (nextAmount === undefined) {
          return bucket
        }
        return { ...bucket, amountCents: nextAmount }
      }),
    },
  }
}

function reconcileIncomeChange(
  plan: AllocationPlan,
  nextIncomeSources: readonly IncomeSource[],
): AllocationResult {
  const currentTotal = getTotalIncomeCents(plan.incomeSources)
  const nextTotal = getTotalIncomeCents(nextIncomeSources)

  if (nextTotal === currentTotal && !hasFormulaBuckets(plan.buckets)) {
    return {
      ok: true,
      plan: {
        ...plan,
        incomeSources: nextIncomeSources,
      },
    }
  }

  const amountLocked = plan.buckets.filter(
    (bucket) => bucket.lock.kind === 'amount',
  )
  const percentLocked = plan.buckets.filter(
    (bucket) => bucket.lock.kind === 'percent',
  )
  const formulaBuckets = plan.buckets.filter(
    (bucket) => bucket.lock.kind === 'formula',
  )
  const unlockedBuckets = plan.buckets.filter(
    (bucket) => bucket.lock.kind === 'none',
  )

  if (
    unlockedBuckets.length === 0 &&
    amountLocked.length === 0 &&
    formulaBuckets.length === 0 &&
    percentLocked.length > 0
  ) {
    const weights = percentLocked.map((bucket) =>
      bucket.lock.kind === 'percent' ? bucket.lock.percent : 0,
    )
    const distributed = distributeLargestRemainder(nextTotal, weights)
    const amountById = new Map<string, number>()
    percentLocked.forEach((bucket, index) => {
      const nextAmount = distributed[index]
      if (nextAmount !== undefined) {
        amountById.set(bucket.id, nextAmount)
      }
    })
    return {
      ok: true,
      plan: {
        incomeSources: nextIncomeSources,
        buckets: plan.buckets.map((bucket) => {
          const nextAmount = amountById.get(bucket.id)
          return nextAmount === undefined
            ? bucket
            : { ...bucket, amountCents: nextAmount }
        }),
      },
    }
  }

  const fixedOverrides = new Map<string, number>()
  for (const bucket of amountLocked) {
    fixedOverrides.set(bucket.id, bucket.amountCents)
  }
  for (const bucket of percentLocked) {
    if (bucket.lock.kind === 'percent') {
      const cents = Math.round((bucket.lock.percent / 100) * nextTotal)
      fixedOverrides.set(bucket.id, cents)
    }
  }

  if (formulaBuckets.length > 0) {
    const solved = solveAllocation({
      incomeSources: nextIncomeSources,
      buckets: plan.buckets,
      fixedOverrides,
      unlockedIds: unlockedBuckets.map((bucket) => bucket.id),
      baselineWeights: new Map(
        unlockedBuckets.map((bucket) => [bucket.id, bucket.amountCents]),
      ),
    })
    if (!solved.ok) {
      return solved
    }

    return {
      ok: true,
      plan: {
        incomeSources: nextIncomeSources,
        buckets: plan.buckets.map((bucket) => ({
          ...bucket,
          amountCents: solved.amounts.get(bucket.id) ?? bucket.amountCents,
        })),
      },
    }
  }

  if (unlockedBuckets.length === 0) {
    return {
      ok: false,
      code: 'NO_UNLOCKED_BUCKETS',
      message:
        'Todas as caixinhas estão bloqueadas. Desbloqueie ao menos uma para absorver a mudança na renda.',
    }
  }

  let totalLockedDemand = 0
  for (const cents of fixedOverrides.values()) {
    totalLockedDemand += cents
  }

  if (totalLockedDemand > nextTotal) {
    return {
      ok: false,
      code: 'INCOME_BELOW_LOCKED_SUM',
      message: `As caixinhas bloqueadas exigem ${formatBRL(totalLockedDemand)}, acima da nova renda de ${formatBRL(nextTotal)}. Desbloqueie uma caixinha primeiro.`,
    }
  }

  const remainingForUnlocked = nextTotal - totalLockedDemand
  const redistributed = distributeLargestRemainder(
    remainingForUnlocked,
    unlockedBuckets.map((bucket) => bucket.amountCents),
  )

  const amountById = new Map<string, number>(fixedOverrides)
  unlockedBuckets.forEach((bucket, index) => {
    const nextAmount = redistributed[index]
    if (nextAmount !== undefined) {
      amountById.set(bucket.id, nextAmount)
    }
  })

  return {
    ok: true,
    plan: {
      incomeSources: nextIncomeSources,
      buckets: plan.buckets.map((bucket) => {
        const nextAmount = amountById.get(bucket.id)
        if (nextAmount === undefined) {
          return bucket
        }
        return { ...bucket, amountCents: nextAmount }
      }),
    },
  }
}

export function toggleIncomeSource(params: {
  readonly plan: AllocationPlan
  readonly incomeSourceId: string
}): AllocationResult {
  const { plan, incomeSourceId } = params
  const exists = plan.incomeSources.some(
    (source) => source.id === incomeSourceId,
  )
  if (!exists) {
    return {
      ok: false,
      code: 'INCOME_SOURCE_NOT_FOUND',
      message: 'Fonte de renda não encontrada.',
    }
  }

  const nextSources = plan.incomeSources.map((source) =>
    source.id === incomeSourceId
      ? { ...source, active: !source.active }
      : source,
  )

  return reconcileIncomeChange(plan, nextSources)
}

export function updateIncomeSourceAmount(params: {
  readonly plan: AllocationPlan
  readonly incomeSourceId: string
  readonly amountCents: number
}): AllocationResult {
  const { plan, incomeSourceId, amountCents } = params
  if (amountCents < 0 || !Number.isFinite(amountCents)) {
    return {
      ok: false,
      code: 'NEGATIVE_AMOUNT',
      message: 'O valor da fonte de renda não pode ser negativo.',
    }
  }

  const exists = plan.incomeSources.some(
    (source) => source.id === incomeSourceId,
  )
  if (!exists) {
    return {
      ok: false,
      code: 'INCOME_SOURCE_NOT_FOUND',
      message: 'Fonte de renda não encontrada.',
    }
  }

  const roundedAmount = Math.round(amountCents)
  const nextSources = plan.incomeSources.map((source) =>
    source.id === incomeSourceId
      ? { ...source, amountCents: roundedAmount }
      : source,
  )

  return reconcileIncomeChange(plan, nextSources)
}

export function renameIncomeSource(params: {
  readonly plan: AllocationPlan
  readonly incomeSourceId: string
  readonly name: string
}): AllocationResult {
  const { plan, incomeSourceId, name } = params
  const exists = plan.incomeSources.some(
    (source) => source.id === incomeSourceId,
  )
  if (!exists) {
    return {
      ok: false,
      code: 'INCOME_SOURCE_NOT_FOUND',
      message: 'Fonte de renda não encontrada.',
    }
  }

  return {
    ok: true,
    plan: {
      ...plan,
      incomeSources: plan.incomeSources.map((source) =>
        source.id === incomeSourceId ? { ...source, name } : source,
      ),
    },
  }
}

export function addIncomeSource(params: {
  readonly plan: AllocationPlan
  readonly name: string
  readonly amountCents: number
  readonly active: boolean
  readonly id?: string
}): AllocationResult {
  const { plan, name, amountCents, active, id } = params
  if (amountCents < 0 || !Number.isFinite(amountCents)) {
    return {
      ok: false,
      code: 'NEGATIVE_AMOUNT',
      message: 'O valor da fonte de renda não pode ser negativo.',
    }
  }

  const nextSource: IncomeSource = {
    id: id ?? `income-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() === '' ? 'Nova renda' : name.trim(),
    amountCents: Math.round(amountCents),
    active,
  }

  return reconcileIncomeChange(plan, [...plan.incomeSources, nextSource])
}

export function removeIncomeSource(params: {
  readonly plan: AllocationPlan
  readonly incomeSourceId: string
}): AllocationResult {
  const { plan, incomeSourceId } = params
  const exists = plan.incomeSources.some(
    (source) => source.id === incomeSourceId,
  )
  if (!exists) {
    return {
      ok: false,
      code: 'INCOME_SOURCE_NOT_FOUND',
      message: 'Fonte de renda não encontrada.',
    }
  }

  const detachedBuckets = detachDeletedReference(
    plan,
    makeIncomeRefKey(incomeSourceId),
  )
  const nextSources = plan.incomeSources.filter(
    (source) => source.id !== incomeSourceId,
  )
  return reconcileIncomeChange(
    { ...plan, buckets: detachedBuckets },
    nextSources,
  )
}

function reorderListById<T extends { readonly id: string }>(
  items: readonly T[],
  fromId: string,
  toId: string,
): readonly T[] | null {
  const fromIndex = items.findIndex((item) => item.id === fromId)
  const toIndex = items.findIndex((item) => item.id === toId)
  if (fromIndex === -1 || toIndex === -1) {
    return null
  }
  if (fromIndex === toIndex) {
    return items
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  if (moved === undefined) {
    return null
  }
  next.splice(toIndex, 0, moved)
  return next
}

export function reorderBuckets(params: {
  readonly plan: AllocationPlan
  readonly fromId: string
  readonly toId: string
}): AllocationResult {
  const { plan, fromId, toId } = params
  const nextBuckets = reorderListById(plan.buckets, fromId, toId)
  if (nextBuckets === null) {
    return {
      ok: false,
      code: 'BUCKET_NOT_FOUND',
      message: 'Caixinha não encontrada.',
    }
  }
  return {
    ok: true,
    plan: {
      ...plan,
      buckets: nextBuckets,
    },
  }
}

export function reorderIncomeSources(params: {
  readonly plan: AllocationPlan
  readonly fromId: string
  readonly toId: string
}): AllocationResult {
  const { plan, fromId, toId } = params
  const nextSources = reorderListById(plan.incomeSources, fromId, toId)
  if (nextSources === null) {
    return {
      ok: false,
      code: 'INCOME_SOURCE_NOT_FOUND',
      message: 'Fonte de renda não encontrada.',
    }
  }
  return {
    ok: true,
    plan: {
      ...plan,
      incomeSources: nextSources,
    },
  }
}
