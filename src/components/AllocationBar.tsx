import { getBucketsTotalByKindCents } from '../domain/allocator'
import { formatBRL, formatPercent, getPercentValue } from '../domain/format'
import type { Bucket } from '../domain/types'
import { BUCKET_COLOR_MAP } from './bucketColors'

interface AllocationBarProps {
  readonly buckets: readonly Bucket[]
  readonly totalIncomeCents: number
  readonly lockedSumCents: number
}

export function AllocationBar({
  buckets,
  totalIncomeCents,
  lockedSumCents,
}: AllocationBarProps) {
  const unlockedSumCents = Math.max(0, totalIncomeCents - lockedSumCents)
  const expenseBuckets = buckets.filter((bucket) => bucket.kind === 'expense')
  const savingsBuckets = buckets.filter((bucket) => bucket.kind === 'savings')
  const expenseSumCents = getBucketsTotalByKindCents(buckets, 'expense')
  const savingsSumCents = getBucketsTotalByKindCents(buckets, 'savings')

  const orderedForBar = [...expenseBuckets, ...savingsBuckets]

  return (
    <aside
      aria-label="Resumo da distribuição do orçamento"
      className="rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-800">Resumo</h2>
        <span className="text-xs font-medium text-teal-700 tabular-nums">
          100% alocado
        </span>
      </div>

      <div className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
        {formatBRL(totalIncomeCents)}
      </div>

      <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
        {orderedForBar.map((bucket) => {
          const widthPercent = getPercentValue(
            bucket.amountCents,
            totalIncomeCents,
          )
          if (widthPercent <= 0) {
            return null
          }
          const color = BUCKET_COLOR_MAP[bucket.color]
          return (
            <div
              key={bucket.id}
              title={`${bucket.name}: ${formatBRL(bucket.amountCents)} (${formatPercent(bucket.amountCents, totalIncomeCents)})`}
              style={{ width: `${widthPercent}%` }}
              className={`${color.barClass} h-full border-r border-white/60 last:border-r-0 transition-[width] duration-150 ease-out`}
            />
          )
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
          <div className="flex items-center justify-between gap-1 text-slate-500">
            <span>Despesas</span>
            <span className="tabular-nums text-slate-400">
              {formatPercent(expenseSumCents, totalIncomeCents)}
            </span>
          </div>
          <div className="mt-0.5 font-semibold text-slate-900 tabular-nums">
            {formatBRL(expenseSumCents)}
          </div>
        </div>
        <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 px-3 py-2">
          <div className="flex items-center justify-between gap-1 text-emerald-800/80">
            <span>Caixinhas</span>
            <span className="tabular-nums text-emerald-700/80">
              {formatPercent(savingsSumCents, totalIncomeCents)}
            </span>
          </div>
          <div className="mt-0.5 font-semibold text-emerald-900 tabular-nums">
            {formatBRL(savingsSumCents)}
          </div>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2.5 border-b border-slate-100 pb-4 text-xs">
        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <div className="text-slate-500">Bloqueado</div>
          <div className="mt-0.5 font-semibold text-slate-900 tabular-nums">
            {formatBRL(lockedSumCents)}
          </div>
        </div>
        <div className="rounded-lg bg-teal-50/60 px-3 py-2">
          <div className="text-slate-500">Livre p/ ajustar</div>
          <div className="mt-0.5 font-semibold text-teal-800 tabular-nums">
            {formatBRL(unlockedSumCents)}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <LegendGroup
          title="Despesas"
          buckets={expenseBuckets}
          totalIncomeCents={totalIncomeCents}
        />
        <LegendGroup
          title="Caixinhas"
          buckets={savingsBuckets}
          totalIncomeCents={totalIncomeCents}
        />
      </div>
    </aside>
  )
}

function LegendGroup({
  title,
  buckets,
  totalIncomeCents,
}: {
  readonly title: string
  readonly buckets: readonly Bucket[]
  readonly totalIncomeCents: number
}) {
  if (buckets.length === 0) {
    return null
  }
  return (
    <div>
      <div className="mb-2 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
        {title}
      </div>
      <ul className="space-y-2">
        {buckets.map((bucket) => {
          const color = BUCKET_COLOR_MAP[bucket.color]
          return (
            <li
              key={bucket.id}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2 text-slate-600">
                <span
                  className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${color.dotClass}`}
                />
                <span className="truncate">{bucket.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums">
                <span className="font-medium text-slate-900">
                  {formatBRL(bucket.amountCents)}
                </span>
                <span className="w-10 text-right text-slate-400">
                  {formatPercent(bucket.amountCents, totalIncomeCents)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
