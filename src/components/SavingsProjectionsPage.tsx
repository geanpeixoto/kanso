import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Target,
  TrendingUp,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  getTotalIncomeCents,
  setBucketGoalFormula,
  toggleIncomeSource,
  updateBucketProjection,
} from '../domain/allocator'
import {
  formatBRL,
  formatBRLNumber,
  parseBRLInput,
  parseIntegerInput,
  parsePercentInput,
} from '../domain/format'
import {
  formatFormulaForDisplay,
  getFormulaReferences,
  type FormulaReferenceOption,
} from '../domain/formula'
import {
  MAX_PROJECTION_HORIZON_MONTHS,
  formatHorizonDuration,
  projectPlanSavings,
  type BucketProjection,
} from '../domain/projections'
import type { SavingsProjection } from '../domain/types'
import { BUCKET_COLOR_MAP } from './bucketColors'
import { FormulaInput } from './FormulaInput'
import { usePlan } from './PlanContext'
import { ProjectionChart } from './ProjectionChart'
import { useTheme } from './ThemeContext'

const HORIZON_PRESETS = [
  { label: '1 ano', months: 12 },
  { label: '2 anos', months: 24 },
  { label: '5 anos', months: 60 },
  { label: '10 anos', months: 120 },
] as const

export function SavingsProjectionsPage() {
  const {
    plan,
    errorMessage,
    horizonMonths,
    applyResult,
    clearError,
    setHorizonMonths,
  } = usePlan()
  const { resolvedTheme } = useTheme()
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null)
  const [customMonthsDraft, setCustomMonthsDraft] = useState<string | null>(
    null,
  )

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)
  const consolidated = projectPlanSavings({ plan, horizonMonths })

  const activeSelection =
    selectedBucketId !== null
      ? consolidated.buckets.find((b) => b.bucketId === selectedBucketId) ??
        null
      : null

  const chartPoints =
    activeSelection !== null ? activeSelection.points : consolidated.points
  const chartAccentHex =
    activeSelection !== null
      ? resolvedTheme === 'dark'
        ? BUCKET_COLOR_MAP[activeSelection.color].darkHex
        : BUCKET_COLOR_MAP[activeSelection.color].hex
      : resolvedTheme === 'dark'
        ? '#2DD4BF'
        : '#0F766E'
  const chartGoalCents =
    activeSelection !== null ? activeSelection.effectiveGoalCents : null
  const goalReferences = getFormulaReferences({
    plan,
    scope: { kind: 'goal' },
  })
  const chartLabel =
    activeSelection !== null ? activeSelection.name : 'Todas as caixinhas'

  const interestSharePercent =
    consolidated.finalBalanceCents > 0
      ? Math.round(
          (consolidated.totalInterestCents / consolidated.finalBalanceCents) *
            1000,
        ) / 10
      : 0

  const commitCustomMonths = (): void => {
    if (customMonthsDraft === null) {
      return
    }
    const parsed = parseIntegerInput(customMonthsDraft)
    setCustomMonthsDraft(null)
    if (parsed !== null && parsed >= 1) {
      setHorizonMonths(Math.min(MAX_PROJECTION_HORIZON_MONTHS, parsed))
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Projeções das Caixinhas
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Simule o acúmulo de capital com base nos aportes mensais do seu
            orçamento, saldo inicial e juros compostos.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Ajustar orçamento</span>
        </Link>
      </header>

      {errorMessage !== null ? (
        <div
          role="alert"
          className="mt-5 flex items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            aria-label="Fechar aviso"
            className="rounded p-0.5 text-amber-700 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <section
        aria-label="Controles de simulação"
        className="mt-6 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Cenário de renda
              </span>
              <span className="tabular-nums text-slate-400 dark:text-slate-500">
                ({formatBRL(totalIncomeCents)}/mês ativo)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {plan.incomeSources.map((source) => (
                <button
                  key={source.id}
                  type="button"
                  role="switch"
                  aria-checked={source.active}
                  onClick={() =>
                    applyResult(
                      toggleIncomeSource({ plan, incomeSourceId: source.id }),
                    )
                  }
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    source.active
                      ? 'border-teal-600/30 bg-teal-50 text-teal-800 hover:bg-teal-100/70 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-950/80'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      source.active
                        ? 'bg-teal-600 dark:bg-teal-400'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                  <span>{source.name}</span>
                  <span className="tabular-nums opacity-75">
                    {formatBRL(source.amountCents)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 lg:text-right">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Horizonte ({formatHorizonDuration(horizonMonths)})
            </div>
            <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
              {HORIZON_PRESETS.map((preset) => {
                const active = horizonMonths === preset.months
                return (
                  <button
                    key={preset.months}
                    type="button"
                    onClick={() => setHorizonMonths(preset.months)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-600 dark:bg-teal-600'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
              <div className="flex items-center rounded-md border border-slate-200 bg-white px-2 py-1 text-xs focus-within:border-teal-600 dark:border-slate-700 dark:bg-slate-950/70 dark:focus-within:border-teal-500">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Horizonte personalizado em meses"
                  value={
                    customMonthsDraft !== null
                      ? customMonthsDraft
                      : String(horizonMonths)
                  }
                  onFocus={() => setCustomMonthsDraft(String(horizonMonths))}
                  onChange={(event) => setCustomMonthsDraft(event.target.value)}
                  onBlur={commitCustomMonths}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur()
                    } else if (event.key === 'Escape') {
                      setCustomMonthsDraft(null)
                      event.currentTarget.blur()
                    }
                  }}
                  className="w-10 bg-transparent text-right font-medium text-slate-800 tabular-nums outline-none dark:text-slate-100"
                />
                <span className="ml-1 text-slate-400 dark:text-slate-500">
                  meses
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {consolidated.buckets.length === 0 ? (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <TrendingUp className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Nenhuma caixinha cadastrada
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Crie uma caixinha ou mova um item de Despesas para Caixinhas na aba
            Orçamento para simular projeções de acúmulo.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Ir para Orçamento
          </Link>
        </section>
      ) : (
        <>
          <section
            aria-label="Resumo consolidado das projeções"
            className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Saldo em {formatHorizonDuration(horizonMonths)}
              </div>
              <div className="mt-1 text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatBRL(consolidated.finalBalanceCents)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Total aportado
              </div>
              <div className="mt-1 text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatBRL(consolidated.totalContributedCents)}
              </div>
              {consolidated.totalInitialBalanceCents > 0 ? (
                <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                  inclui {formatBRL(consolidated.totalInitialBalanceCents)}{' '}
                  inicial
                </div>
              ) : null}
            </div>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/40">
              <div className="text-xs text-emerald-800/80 dark:text-emerald-300/90">
                Rendimentos
              </div>
              <div className="mt-1 text-xl font-bold tracking-tight text-emerald-900 tabular-nums dark:text-emerald-200">
                +{formatBRL(consolidated.totalInterestCents)}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-700/80 tabular-nums dark:text-emerald-400/80">
                {interestSharePercent.toString().replace('.', ',')}% do saldo
                final
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Aporte mensal total
              </div>
              <div className="mt-1 text-xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatBRL(consolidated.totalMonthlyContributionCents)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                {consolidated.buckets.length}{' '}
                {consolidated.buckets.length === 1 ? 'caixinha' : 'caixinhas'}
              </div>
            </div>
          </section>

          <section
            aria-label="Evolução do patrimônio"
            className="mt-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Curva de acúmulo — {chartLabel}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Juros compostos mensais com aporte ao final de cada mês.
                  Informe a taxa líquida ou real desejada.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedBucketId(null)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    activeSelection === null
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  Todas
                </button>
                {consolidated.buckets.map((bp) => {
                  const color = BUCKET_COLOR_MAP[bp.color]
                  const active = activeSelection?.bucketId === bp.bucketId
                  return (
                    <button
                      key={bp.bucketId}
                      type="button"
                      onClick={() => setSelectedBucketId(bp.bucketId)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${color.dotClass}`}
                      />
                      <span>{bp.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <ProjectionChart
              points={chartPoints}
              accentHex={chartAccentHex}
              goalCents={chartGoalCents}
              label={chartLabel}
            />
          </section>

          <section aria-label="Projeção por caixinha" className="mt-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Parâmetros por caixinha
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {consolidated.buckets.map((bp) => (
                <SavingsProjectionCard
                  key={bp.bucketId}
                  bucketProjection={bp}
                  goalFormulaDisplay={
                    bp.projection.goalFormula !== null
                      ? formatFormulaForDisplay({
                          plan,
                          expression: bp.projection.goalFormula,
                        })
                      : null
                  }
                  goalReferences={goalReferences}
                  horizonMonths={horizonMonths}
                  isSelected={activeSelection?.bucketId === bp.bucketId}
                  onSelect={() =>
                    setSelectedBucketId((prev) =>
                      prev === bp.bucketId ? null : bp.bucketId,
                    )
                  }
                  onUpdateProjection={(patch) =>
                    applyResult(
                      updateBucketProjection({
                        plan,
                        bucketId: bp.bucketId,
                        patch,
                      }),
                    )
                  }
                  onSetGoalFormula={(rawInput) =>
                    applyResult(
                      setBucketGoalFormula({
                        plan,
                        bucketId: bp.bucketId,
                        rawInput,
                      }),
                    )
                  }
                />
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  )
}

function SavingsProjectionCard({
  bucketProjection,
  goalFormulaDisplay,
  goalReferences,
  horizonMonths,
  isSelected,
  onSelect,
  onUpdateProjection,
  onSetGoalFormula,
}: {
  readonly bucketProjection: BucketProjection
  readonly goalFormulaDisplay: string | null
  readonly goalReferences: readonly FormulaReferenceOption[]
  readonly horizonMonths: number
  readonly isSelected: boolean
  readonly onSelect: () => void
  readonly onUpdateProjection: (patch: Partial<SavingsProjection>) => void
  readonly onSetGoalFormula: (rawInput: string) => void
}) {
  const { projection, effectiveGoalCents } = bucketProjection
  const color = BUCKET_COLOR_MAP[bucketProjection.color]

  const [initialDraft, setInitialDraft] = useState<string | null>(null)
  const [rateDraft, setRateDraft] = useState<string | null>(null)
  const [goalDraft, setGoalDraft] = useState<string | null>(null)

  const formattedRate = projection.annualRatePercent
    .toString()
    .replace('.', ',')
  const committedGoalValue =
    goalFormulaDisplay !== null
      ? goalFormulaDisplay
      : projection.goalCents !== null
        ? formatBRLNumber(projection.goalCents)
        : ''
  const displayedGoalValue = goalDraft !== null ? goalDraft : committedGoalValue
  const isGoalFormulaMode =
    goalDraft !== null
      ? goalDraft.includes('@')
      : projection.goalFormula !== null

  const commitInitial = (): void => {
    if (initialDraft === null) return
    const parsed = parseBRLInput(initialDraft)
    setInitialDraft(null)
    if (parsed !== null && parsed !== projection.initialBalanceCents) {
      onUpdateProjection({ initialBalanceCents: parsed })
    }
  }

  const commitRate = (): void => {
    if (rateDraft === null) return
    const parsed = parsePercentInput(rateDraft)
    setRateDraft(null)
    if (parsed !== null && parsed !== projection.annualRatePercent) {
      onUpdateProjection({ annualRatePercent: parsed })
    }
  }

  const commitGoal = (raw: string): void => {
    const trimmed = raw.trim()
    setGoalDraft(null)
    if (trimmed === '') {
      if (projection.goalCents !== null || projection.goalFormula !== null) {
        onUpdateProjection({ goalCents: null, goalFormula: null })
      }
      return
    }
    if (trimmed.includes('@')) {
      onSetGoalFormula(trimmed)
      return
    }
    const parsed = parseBRLInput(trimmed)
    if (parsed !== null) {
      const nextGoal = parsed === 0 ? null : parsed
      if (
        nextGoal !== projection.goalCents ||
        projection.goalFormula !== null
      ) {
        onUpdateProjection({ goalCents: nextGoal, goalFormula: null })
      }
    }
  }

  const goalProgressPercent =
    effectiveGoalCents !== null && effectiveGoalCents > 0
      ? Math.min(
          100,
          Math.round(
            (bucketProjection.finalBalanceCents / effectiveGoalCents) * 100,
          ),
        )
      : null

  return (
    <article
      className={`rounded-xl border bg-white p-5 transition-colors dark:bg-slate-900 ${
        isSelected
          ? 'border-teal-600 ring-2 ring-teal-600/20 dark:border-teal-500 dark:ring-teal-500/25'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`h-3 w-3 shrink-0 rounded-full ${color.dotClass}`}
          />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {bucketProjection.name}
            </h3>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Aporte: {formatBRL(bucketProjection.monthlyContributionCents)}/mês
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSelect}
          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            isSelected
              ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
          }`}
        >
          {isSelected ? 'No gráfico' : 'Ver no gráfico'}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="block text-[11px] leading-4 font-medium text-slate-500 dark:text-slate-400">
            Saldo inicial
          </span>
          <div className="mt-1 flex h-9 items-center rounded-md border border-slate-200 bg-white px-2.5 text-sm focus-within:border-teal-600 dark:border-slate-700/80 dark:bg-slate-950/70 dark:focus-within:border-teal-500">
            <span className="mr-1 text-xs text-slate-400 dark:text-slate-500">
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label={`Saldo inicial de ${bucketProjection.name}`}
              value={
                initialDraft !== null
                  ? initialDraft
                  : formatBRLNumber(projection.initialBalanceCents)
              }
              onFocus={() =>
                setInitialDraft(formatBRLNumber(projection.initialBalanceCents))
              }
              onChange={(event) => setInitialDraft(event.target.value)}
              onBlur={commitInitial}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  setInitialDraft(null)
                  event.currentTarget.blur()
                }
              }}
              className="w-full bg-transparent text-right font-medium text-slate-900 tabular-nums outline-none dark:text-slate-100"
            />
          </div>
        </label>

        <label className="block">
          <span className="block text-[11px] leading-4 font-medium text-slate-500 dark:text-slate-400">
            Rendimento anual
          </span>
          <div className="mt-1 flex h-9 items-center rounded-md border border-slate-200 bg-white px-2.5 text-sm focus-within:border-teal-600 dark:border-slate-700/80 dark:bg-slate-950/70 dark:focus-within:border-teal-500">
            <input
              type="text"
              inputMode="decimal"
              aria-label={`Taxa anual de ${bucketProjection.name}`}
              value={rateDraft !== null ? rateDraft : formattedRate}
              onFocus={() => setRateDraft(formattedRate)}
              onChange={(event) => setRateDraft(event.target.value)}
              onBlur={commitRate}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  setRateDraft(null)
                  event.currentTarget.blur()
                }
              }}
              className="w-full bg-transparent text-right font-medium text-slate-900 tabular-nums outline-none dark:text-slate-100"
            />
            <span className="ml-1 shrink-0 text-xs text-slate-400 dark:text-slate-500">
              % a.a.
            </span>
          </div>
        </label>

        <div className="relative block">
          <span className="block text-[11px] leading-4 font-medium whitespace-nowrap text-slate-500 dark:text-slate-400">
            Meta (opcional)
          </span>
          <div className="mt-1">
            <FormulaInput
              value={displayedGoalValue}
              onChange={(next) => setGoalDraft(next)}
              onCommit={commitGoal}
              onCancel={() => setGoalDraft(null)}
              references={goalReferences}
              placeholder="—"
              ariaLabel={`Meta de ${bucketProjection.name}`}
              prefix={
                isGoalFormulaMode ? (
                  <span className="mr-1 font-mono text-xs font-semibold text-violet-700 dark:text-violet-400">
                    =
                  </span>
                ) : (
                  <span className="mr-1 text-xs text-slate-400 dark:text-slate-500">
                    R$
                  </span>
                )
              }
              containerClassName={`h-9 py-0 ${
                projection.goalFormula !== null
                  ? 'border-violet-200 bg-violet-50/30 dark:border-violet-700/70 dark:bg-violet-950/40'
                  : ''
              }`}
              inputClassName={
                isGoalFormulaMode
                  ? 'font-mono text-xs font-medium text-violet-900 dark:text-violet-200'
                  : 'text-right font-medium tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600'
              }
            />
          </div>
          {projection.goalFormula !== null && effectiveGoalCents !== null ? (
            <div className="pointer-events-none absolute top-full right-0 mt-0.5 text-[11px] leading-4 font-medium whitespace-nowrap text-violet-700 tabular-nums dark:text-violet-400">
              = {formatBRL(effectiveGoalCents)}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5 text-xs tabular-nums dark:border-slate-800">
        <div>
          <div className="text-slate-400 dark:text-slate-500">
            Em {formatHorizonDuration(horizonMonths)}
          </div>
          <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {formatBRL(bucketProjection.finalBalanceCents)}
          </div>
        </div>
        <div>
          <div className="text-slate-400 dark:text-slate-500">Aportado</div>
          <div className="mt-0.5 font-medium text-slate-700 dark:text-slate-300">
            {formatBRL(bucketProjection.totalContributedCents)}
          </div>
        </div>
        <div>
          <div className="text-slate-400 dark:text-slate-500">Rendimentos</div>
          <div className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
            +{formatBRL(bucketProjection.totalInterestCents)}
          </div>
        </div>
      </div>

      {effectiveGoalCents !== null ? (
        <div className="mt-3.5 rounded-lg bg-amber-50/60 px-3 py-2 text-xs dark:bg-amber-950/40">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-900 dark:text-amber-200">
              {bucketProjection.goalReachedMonth === 0 ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Target className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              )}
              {bucketProjection.goalReachedMonth !== null
                ? bucketProjection.goalReachedMonth === 0
                  ? 'Meta já atingida'
                  : `Meta atingida em ${formatHorizonDuration(bucketProjection.goalReachedMonth)}`
                : 'Meta não atingida em 50 anos'}
            </span>
            {goalProgressPercent !== null ? (
              <span className="font-semibold text-amber-800 tabular-nums dark:text-amber-300">
                {goalProgressPercent}% no horizonte
              </span>
            ) : null}
          </div>
          {goalProgressPercent !== null ? (
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-900/60">
              <div
                style={{ width: `${goalProgressPercent}%` }}
                className="h-full rounded-full bg-amber-500 transition-[width] duration-150 dark:bg-amber-400"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
