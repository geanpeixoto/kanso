import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { formatBRL } from '../domain/format'
import type { IncomeSource } from '../domain/types'

interface IncomeScenarioStripProps {
  readonly incomeSources: readonly IncomeSource[]
  readonly totalIncomeCents: number
  readonly onToggle: (incomeSourceId: string) => void
}

export function IncomeScenarioStrip({
  incomeSources,
  totalIncomeCents,
  onToggle,
}: IncomeScenarioStripProps) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Cenário de renda
          </span>
          <span className="tabular-nums text-slate-400 dark:text-slate-500">
            ({formatBRL(totalIncomeCents)}/mês ativo)
          </span>
        </div>

        <Link
          to="/rendas"
          className="inline-flex items-center gap-1 font-medium text-teal-700 transition-colors hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
        >
          <span>Gerenciar rendas</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {incomeSources.map((source) => (
          <button
            key={source.id}
            type="button"
            role="switch"
            aria-checked={source.active}
            onClick={() => onToggle(source.id)}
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
  )
}
