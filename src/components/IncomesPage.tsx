import { Link } from '@tanstack/react-router'
import { AlertCircle, ArrowRight, X } from 'lucide-react'
import {
  addIncomeSource,
  getTotalIncomeCents,
  removeIncomeSource,
  renameIncomeSource,
  reorderIncomeSources,
  toggleIncomeSource,
  updateIncomeSourceAmount,
} from '../domain/allocator'
import { formatBRL, formatPercent, getPercentValue } from '../domain/format'
import { IncomeSourcesPanel } from './IncomeSourcesPanel'
import { usePlan } from './PlanContext'

export function IncomesPage() {
  const { plan, errorMessage, applyResult, clearError } = usePlan()

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)
  const activeSources = plan.incomeSources.filter((source) => source.active)
  const inactiveSources = plan.incomeSources.filter((source) => !source.active)
  const inactiveSumCents = inactiveSources.reduce(
    (sum, source) => sum + source.amountCents,
    0,
  )

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Rendas
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Cadastre e organize suas fontes de renda mensais. As fontes ativas
          compõem a renda total usada no orçamento e nas projeções.
        </p>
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

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <IncomeSourcesPanel
          incomeSources={plan.incomeSources}
          onToggle={(incomeSourceId) =>
            applyResult(toggleIncomeSource({ plan, incomeSourceId }))
          }
          onUpdateAmount={(incomeSourceId, amountCents) =>
            applyResult(
              updateIncomeSourceAmount({ plan, incomeSourceId, amountCents }),
            )
          }
          onRename={(incomeSourceId, name) =>
            applyResult(renameIncomeSource({ plan, incomeSourceId, name }))
          }
          onAdd={(name, amountCents) =>
            applyResult(
              addIncomeSource({ plan, name, amountCents, active: true }),
            )
          }
          onRemove={(incomeSourceId) =>
            applyResult(removeIncomeSource({ plan, incomeSourceId }))
          }
          onReorder={(fromId, toId) =>
            applyResult(reorderIncomeSources({ plan, fromId, toId }))
          }
        />

        <aside
          aria-label="Resumo das rendas"
          className="rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Resumo
            </h2>
            <span className="text-xs font-medium text-teal-700 tabular-nums dark:text-teal-400">
              {activeSources.length} de {plan.incomeSources.length}{' '}
              {plan.incomeSources.length === 1 ? 'ativa' : 'ativas'}
            </span>
          </div>

          <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {formatBRL(totalIncomeCents)}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Renda total ativa por mês
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-b border-slate-100 pb-4 text-xs dark:border-slate-800">
            <div className="rounded-lg bg-teal-50/60 px-3 py-2 dark:bg-teal-950/40">
              <div className="text-slate-500 dark:text-slate-400">Ativas</div>
              <div className="mt-0.5 font-semibold text-teal-800 tabular-nums dark:text-teal-300">
                {formatBRL(totalIncomeCents)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              <div className="text-slate-500 dark:text-slate-400">Inativas</div>
              <div className="mt-0.5 font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatBRL(inactiveSumCents)}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-2 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                Participação na renda ativa
              </div>
              {activeSources.length > 0 ? (
                <ul className="space-y-2.5">
                  {activeSources.map((source) => {
                    const sharePercent = getPercentValue(
                      source.amountCents,
                      totalIncomeCents,
                    )
                    return (
                      <li key={source.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-700 dark:text-slate-300">
                            {source.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-2 tabular-nums">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {formatBRL(source.amountCents)}
                            </span>
                            <span className="w-10 text-right text-slate-400 dark:text-slate-500">
                              {formatPercent(
                                source.amountCents,
                                totalIncomeCents,
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            style={{ width: `${sharePercent}%` }}
                            className="h-full rounded-full bg-teal-600 transition-[width] duration-150 ease-out dark:bg-teal-500"
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Nenhuma fonte de renda ativa no momento.
                </p>
              )}
            </div>

            {inactiveSources.length > 0 ? (
              <div>
                <div className="mb-2 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                  Inativas
                </div>
                <ul className="space-y-1.5">
                  {inactiveSources.map((source) => (
                    <li
                      key={source.id}
                      className="flex items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500"
                    >
                      <span className="truncate">{source.name}</span>
                      <span className="shrink-0 tabular-nums">
                        {formatBRL(source.amountCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 transition-colors hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              <span>Ver distribuição no orçamento</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </main>
  )
}
