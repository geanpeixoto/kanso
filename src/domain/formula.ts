import { evaluateNumericExpression } from './format'
import type { AllocationPlan, Bucket, BucketKind } from './types'

export const TOTAL_EXPENSES_KEY = 'total:expenses'
export const TOTAL_SAVINGS_KEY = 'total:savings'
export const TOTAL_INCOME_KEY = 'total:income'

export type FormulaReferenceKind =
  | 'total-expenses'
  | 'total-savings'
  | 'total-income'
  | 'income'
  | 'bucket'

export type FormulaReferenceGroup =
  | 'Totais'
  | 'Fontes de renda'
  | 'Despesas'
  | 'Caixinhas'

export interface FormulaReferenceOption {
  readonly key: string
  readonly token: string
  readonly label: string
  readonly group: FormulaReferenceGroup
  readonly kind: FormulaReferenceKind
  readonly targetId: string | null
  readonly currentCents: number
}

export type FormulaScope =
  | { readonly kind: 'goal' }
  | {
      readonly kind: 'bucket'
      readonly bucketId: string
      readonly bucketKind: BucketKind
    }

export type ParseFormulaResult =
  | {
      readonly ok: true
      readonly expression: string
      readonly referencedKeys: readonly string[]
    }
  | {
      readonly ok: false
      readonly message: string
    }

const PLACEHOLDER_REGEX = /\{\{([a-z]+:[^}]+)\}\}/g
const DISPLAY_TOKEN_REGEX = /@([A-Za-z0-9_]+)/g

export function makeBucketRefKey(bucketId: string): string {
  return `bucket:${bucketId}`
}

export function makeIncomeRefKey(incomeSourceId: string): string {
  return `income:${incomeSourceId}`
}

export function extractFormulaReferenceKeys(
  expression: string,
): readonly string[] {
  const keys = new Set<string>()
  const regex = new RegExp(PLACEHOLDER_REGEX.source, 'g')
  let match: RegExpExecArray | null = regex.exec(expression)
  while (match !== null) {
    const key = match[1]
    if (key !== undefined) {
      keys.add(key)
    }
    match = regex.exec(expression)
  }
  return [...keys]
}

export function normalizeNameToToken(name: string, fallback: string): string {
  const stripped = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
  const words = stripped.split(/[^A-Za-z0-9]+/).filter((part) => part !== '')
  if (words.length === 0) {
    return fallback
  }
  const joined = words
    .map((word) => {
      const first = word.charAt(0).toUpperCase()
      return `${first}${word.slice(1)}`
    })
    .join('')
  if (/^[0-9]/.test(joined)) {
    return `${fallback}${joined}`
  }
  return joined
}

function allocateUniqueToken(
  desired: string,
  usedLower: Set<string>,
): string {
  if (!usedLower.has(desired.toLowerCase())) {
    usedLower.add(desired.toLowerCase())
    return desired
  }
  let suffix = 2
  while (usedLower.has(`${desired}${suffix}`.toLowerCase())) {
    suffix += 1
  }
  const next = `${desired}${suffix}`
  usedLower.add(next.toLowerCase())
  return next
}

export function getAllPlanReferences(
  plan: AllocationPlan,
): readonly FormulaReferenceOption[] {
  const totalIncomeCents = plan.incomeSources.reduce(
    (sum, source) => (source.active ? sum + source.amountCents : sum),
    0,
  )
  const totalExpensesCents = plan.buckets.reduce(
    (sum, bucket) =>
      bucket.kind === 'expense' ? sum + bucket.amountCents : sum,
    0,
  )
  const totalSavingsCents = plan.buckets.reduce(
    (sum, bucket) =>
      bucket.kind === 'savings' ? sum + bucket.amountCents : sum,
    0,
  )

  const usedLower = new Set<string>()
  const options: FormulaReferenceOption[] = [
    {
      key: TOTAL_EXPENSES_KEY,
      token: allocateUniqueToken('Despesas', usedLower),
      label: 'Total de Despesas',
      group: 'Totais',
      kind: 'total-expenses',
      targetId: null,
      currentCents: totalExpensesCents,
    },
    {
      key: TOTAL_SAVINGS_KEY,
      token: allocateUniqueToken('Caixinhas', usedLower),
      label: 'Total de Caixinhas',
      group: 'Totais',
      kind: 'total-savings',
      targetId: null,
      currentCents: totalSavingsCents,
    },
    {
      key: TOTAL_INCOME_KEY,
      token: allocateUniqueToken('RendaTotal', usedLower),
      label: 'Renda Total',
      group: 'Totais',
      kind: 'total-income',
      targetId: null,
      currentCents: totalIncomeCents,
    },
  ]

  for (const source of plan.incomeSources) {
    const baseToken = normalizeNameToToken(source.name, 'Renda')
    options.push({
      key: makeIncomeRefKey(source.id),
      token: allocateUniqueToken(baseToken, usedLower),
      label: source.name,
      group: 'Fontes de renda',
      kind: 'income',
      targetId: source.id,
      currentCents: source.active ? source.amountCents : 0,
    })
  }

  for (const bucket of plan.buckets) {
    const fallback = bucket.kind === 'expense' ? 'Despesa' : 'Caixinha'
    const baseToken = normalizeNameToToken(bucket.name, fallback)
    options.push({
      key: makeBucketRefKey(bucket.id),
      token: allocateUniqueToken(baseToken, usedLower),
      label: bucket.name,
      group: bucket.kind === 'expense' ? 'Despesas' : 'Caixinhas',
      kind: 'bucket',
      targetId: bucket.id,
      currentCents: bucket.amountCents,
    })
  }

  return options
}

function hasOtherGroupFormulaDependingOnGroup(params: {
  readonly buckets: readonly Bucket[]
  readonly sourceGroup: BucketKind
  readonly targetGroup: BucketKind
}): boolean {
  const { buckets, sourceGroup, targetGroup } = params
  const targetTotalKey =
    targetGroup === 'expense' ? TOTAL_EXPENSES_KEY : TOTAL_SAVINGS_KEY
  const targetBucketKeys = new Set(
    buckets
      .filter((bucket) => bucket.kind === targetGroup)
      .map((bucket) => makeBucketRefKey(bucket.id)),
  )

  return buckets.some((bucket) => {
    if (bucket.kind !== sourceGroup || bucket.lock.kind !== 'formula') {
      return false
    }
    const keys = extractFormulaReferenceKeys(bucket.lock.expression)
    return keys.some(
      (key) => key === targetTotalKey || targetBucketKeys.has(key),
    )
  })
}

export function getFormulaReferences(params: {
  readonly plan: AllocationPlan
  readonly scope: FormulaScope
}): readonly FormulaReferenceOption[] {
  const { plan, scope } = params
  const all = getAllPlanReferences(plan)

  if (scope.kind === 'goal') {
    return all
  }

  const bucketById = new Map(plan.buckets.map((bucket) => [bucket.id, bucket]))
  const ownTotalKey =
    scope.bucketKind === 'expense' ? TOTAL_EXPENSES_KEY : TOTAL_SAVINGS_KEY
  const otherKind: BucketKind =
    scope.bucketKind === 'expense' ? 'savings' : 'expense'
  const otherTotalKey =
    otherKind === 'expense' ? TOTAL_EXPENSES_KEY : TOTAL_SAVINGS_KEY

  const otherGroupDependsOnMine = hasOtherGroupFormulaDependingOnGroup({
    buckets: plan.buckets,
    sourceGroup: otherKind,
    targetGroup: scope.bucketKind,
  })

  return all.filter((option) => {
    if (option.key === ownTotalKey) {
      return false
    }
    if (option.key === otherTotalKey && otherGroupDependsOnMine) {
      return false
    }
    if (option.kind === 'bucket' && option.targetId !== null) {
      if (option.targetId === scope.bucketId) {
        return false
      }
      const target = bucketById.get(option.targetId)
      if (!target || target.lock.kind === 'formula') {
        return false
      }
    }
    return true
  })
}

export function findBucketsReferencingBucket(
  buckets: readonly Bucket[],
  targetBucketId: string,
): readonly Bucket[] {
  const targetKey = makeBucketRefKey(targetBucketId)
  return buckets.filter((bucket) => {
    if (bucket.lock.kind !== 'formula') {
      return false
    }
    return extractFormulaReferenceKeys(bucket.lock.expression).includes(
      targetKey,
    )
  })
}

export function parseFormulaInput(params: {
  readonly plan: AllocationPlan
  readonly rawInput: string
  readonly scope: FormulaScope
}): ParseFormulaResult {
  const { plan, rawInput, scope } = params
  const trimmed = rawInput.trim()
  if (trimmed === '') {
    return { ok: false, message: 'Informe uma fórmula (ex.: @Despesas * 6).' }
  }

  const allRefs = getAllPlanReferences(plan)
  const allowedRefs = getFormulaReferences({ plan, scope })
  const allByLowerToken = new Map(
    allRefs.map((ref) => [ref.token.toLowerCase(), ref]),
  )
  const allowedKeys = new Set(allowedRefs.map((ref) => ref.key))
  const bucketById = new Map(plan.buckets.map((bucket) => [bucket.id, bucket]))

  const referencedKeys = new Set<string>()
  let errorMessage: string | null = null

  const canonical = trimmed.replace(
    new RegExp(DISPLAY_TOKEN_REGEX.source, 'g'),
    (fullMatch, rawToken: string) => {
      if (errorMessage !== null) {
        return fullMatch
      }
      const option = allByLowerToken.get(rawToken.toLowerCase())
      if (option === undefined) {
        errorMessage = `Referência desconhecida: @${rawToken}.`
        return fullMatch
      }
      if (!allowedKeys.has(option.key)) {
        if (scope.kind === 'bucket') {
          if (option.targetId === scope.bucketId) {
            errorMessage = 'Uma entrada não pode referenciar a si mesma.'
          } else if (option.key === TOTAL_EXPENSES_KEY && scope.bucketKind === 'expense') {
            errorMessage = 'Uma despesa não pode referenciar @Despesas.'
          } else if (option.key === TOTAL_SAVINGS_KEY && scope.bucketKind === 'savings') {
            errorMessage = 'Uma caixinha não pode referenciar @Caixinhas.'
          } else if (
            option.kind === 'bucket' &&
            option.targetId !== null &&
            bucketById.get(option.targetId)?.lock.kind === 'formula'
          ) {
            errorMessage =
              'Não é permitido encadear fórmulas: referencie apenas entradas simples.'
          } else {
            errorMessage = `A referência @${option.token} criaria uma dependência circular entre grupos.`
          }
        } else {
          errorMessage = `Referência não permitida: @${option.token}.`
        }
        return fullMatch
      }
      referencedKeys.add(option.key)
      return `{{${option.key}}}`
    },
  )

  if (errorMessage !== null) {
    return { ok: false, message: errorMessage }
  }

  if (canonical.includes('@')) {
    return {
      ok: false,
      message: 'Referência @ incompleta. Selecione uma opção da lista.',
    }
  }

  if (referencedKeys.size === 0) {
    return {
      ok: false,
      message:
        'Use ao menos uma referência com @ (ex.: @Despesas * 6 ou @LivreSeu * 1,5).',
    }
  }

  // Validate arithmetic syntax with neutral non-zero placeholders
  const syntaxProbe = canonical.replace(
    new RegExp(PLACEHOLDER_REGEX.source, 'g'),
    '(100)',
  )
  const syntaxEval = evaluateNumericExpression(syntaxProbe)
  if (syntaxEval === null) {
    return {
      ok: false,
      message:
        'Fórmula inválida. Use números, referências @ e operadores +, -, *, / ou parênteses.',
    }
  }

  return {
    ok: true,
    expression: canonical,
    referencedKeys: [...referencedKeys],
  }
}

export function formatFormulaForDisplay(params: {
  readonly plan: AllocationPlan
  readonly expression: string
}): string {
  const { plan, expression } = params
  const allRefs = getAllPlanReferences(plan)
  const tokenByKey = new Map(allRefs.map((ref) => [ref.key, ref.token]))

  return expression.replace(
    new RegExp(PLACEHOLDER_REGEX.source, 'g'),
    (_fullMatch, key: string) => {
      const token = tokenByKey.get(key)
      return token !== undefined ? `@${token}` : '@ReferenciaRemovida'
    },
  )
}

export function evaluateFormulaCents(params: {
  readonly expression: string
  readonly plan: AllocationPlan
  readonly bucketAmountsOverride?: ReadonlyMap<string, number>
}): number | null {
  const { expression, plan, bucketAmountsOverride } = params
  const getBucketAmount = (bucket: Bucket): number =>
    bucketAmountsOverride?.get(bucket.id) ?? bucket.amountCents

  const totalIncomeCents = plan.incomeSources.reduce(
    (sum, source) => (source.active ? sum + source.amountCents : sum),
    0,
  )
  const totalExpensesCents = plan.buckets.reduce(
    (sum, bucket) =>
      bucket.kind === 'expense' ? sum + getBucketAmount(bucket) : sum,
    0,
  )
  const totalSavingsCents = plan.buckets.reduce(
    (sum, bucket) =>
      bucket.kind === 'savings' ? sum + getBucketAmount(bucket) : sum,
    0,
  )

  const valueByKey = new Map<string, number>([
    [TOTAL_EXPENSES_KEY, totalExpensesCents],
    [TOTAL_SAVINGS_KEY, totalSavingsCents],
    [TOTAL_INCOME_KEY, totalIncomeCents],
  ])

  for (const source of plan.incomeSources) {
    valueByKey.set(
      makeIncomeRefKey(source.id),
      source.active ? source.amountCents : 0,
    )
  }
  for (const bucket of plan.buckets) {
    valueByKey.set(makeBucketRefKey(bucket.id), getBucketAmount(bucket))
  }

  let missingRef = false
  const substituted = expression.replace(
    new RegExp(PLACEHOLDER_REGEX.source, 'g'),
    (_fullMatch, key: string) => {
      const cents = valueByKey.get(key)
      if (cents === undefined) {
        missingRef = true
        return '0'
      }
      return `(${(cents / 100).toString()})`
    },
  )

  if (missingRef) {
    return null
  }

  const evaluatedReais = evaluateNumericExpression(substituted)
  if (
    evaluatedReais === null ||
    !Number.isFinite(evaluatedReais) ||
    evaluatedReais < 0
  ) {
    return null
  }

  return Math.round(evaluatedReais * 100)
}

export function resolveEffectiveGoalCents(params: {
  readonly plan: AllocationPlan
  readonly bucket: Bucket
}): number | null {
  const { plan, bucket } = params
  if (bucket.projection.goalFormula !== null) {
    return evaluateFormulaCents({
      expression: bucket.projection.goalFormula,
      plan,
    })
  }
  return bucket.projection.goalCents
}

export function validateBucketFormulaReferences(params: {
  readonly plan: AllocationPlan
  readonly bucketId: string
  readonly bucketKind: BucketKind
  readonly expression: string
}): boolean {
  const allowed = new Set(
    getFormulaReferences({
      plan: params.plan,
      scope: {
        kind: 'bucket',
        bucketId: params.bucketId,
        bucketKind: params.bucketKind,
      },
    }).map((ref) => ref.key),
  )
  const keys = extractFormulaReferenceKeys(params.expression)
  return keys.length > 0 && keys.every((key) => allowed.has(key))
}
