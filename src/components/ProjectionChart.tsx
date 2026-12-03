import { useState } from 'react'
import { formatBRL } from '../domain/format'
import {
  formatHorizonDuration,
  type ProjectionPoint,
} from '../domain/projections'

interface ProjectionChartProps {
  readonly points: readonly ProjectionPoint[]
  readonly accentHex: string
  readonly goalCents: number | null
  readonly label: string
}

function formatAxisBRL(cents: number): string {
  const value = cents / 100
  if (value >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(1).replace('.', ',')}M`
  }
  if (value >= 1_000) {
    const thousands = value / 1_000
    const formatted =
      thousands >= 100 || Number.isInteger(thousands)
        ? Math.round(thousands).toString()
        : thousands.toFixed(1).replace('.', ',')
    return `R$ ${formatted}k`
  }
  return formatBRL(cents)
}

function formatMonthTick(month: number, totalMonths: number): string {
  if (month === 0) {
    return 'Hoje'
  }
  if (totalMonths >= 24 && month % 12 === 0) {
    return `${month / 12}a`
  }
  return `${month}m`
}

export function ProjectionChart({
  points,
  accentHex,
  goalCents,
  label,
}: ProjectionChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const width = 720
  const height = 260
  const padLeft = 64
  const padRight = 20
  const padTop = 18
  const padBottom = 32
  const plotWidth = width - padLeft - padRight
  const plotHeight = height - padTop - padBottom

  const lastPoint = points[points.length - 1]
  const totalMonths = lastPoint?.month ?? 1
  const maxPointBalance = points.reduce(
    (max, p) => Math.max(max, p.balanceCents),
    0,
  )
  const rawMax = Math.max(maxPointBalance, goalCents ?? 0, 100_000)
  const yMax = rawMax * 1.08

  const xForMonth = (month: number): number =>
    padLeft + (totalMonths > 0 ? (month / totalMonths) * plotWidth : 0)

  const yForCents = (cents: number): number =>
    padTop + plotHeight - (yMax > 0 ? (cents / yMax) * plotHeight : 0)

  const balanceLinePath = points
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xForMonth(p.month).toFixed(1)} ${yForCents(p.balanceCents).toFixed(1)}`,
    )
    .join(' ')

  const contributedLinePath = points
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xForMonth(p.month).toFixed(1)} ${yForCents(p.contributedCents).toFixed(1)}`,
    )
    .join(' ')

  const baselineY = (padTop + plotHeight).toFixed(1)
  const firstX = xForMonth(0).toFixed(1)
  const lastX = xForMonth(totalMonths).toFixed(1)

  const balanceAreaPath =
    points.length > 0
      ? `${balanceLinePath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`
      : ''

  const contributedAreaPath =
    points.length > 0
      ? `${contributedLinePath} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`
      : ''

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    cents: Math.round(yMax * ratio),
    y: yForCents(yMax * ratio),
  }))

  const xTickCount = Math.min(6, totalMonths)
  const xTicks: number[] = []
  if (xTickCount > 0) {
    for (let i = 0; i <= xTickCount; i += 1) {
      const month = Math.round((totalMonths * i) / xTickCount)
      if (!xTicks.includes(month)) {
        xTicks.push(month)
      }
    }
  }

  const activePoint =
    hoveredIndex !== null ? points[hoveredIndex] ?? lastPoint : lastPoint

  const handlePointerMove = (
    event: React.MouseEvent<SVGSVGElement, MouseEvent>,
  ): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || points.length <= 1) {
      return
    }
    const relX = ((event.clientX - rect.left) / rect.width) * width
    const clampedX = Math.max(padLeft, Math.min(width - padRight, relX))
    const ratio = (clampedX - padLeft) / plotWidth
    const idx = Math.round(ratio * (points.length - 1))
    setHoveredIndex(Math.max(0, Math.min(points.length - 1, idx)))
  }

  return (
    <div>
      {activePoint !== undefined ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-800/60">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {activePoint.month === 0
              ? 'Hoje (saldo inicial)'
              : `Em ${formatHorizonDuration(activePoint.month)}`}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: accentHex }}
              />
              Total:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatBRL(activePoint.balanceCents)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-500" />
              Aportado:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatBRL(activePoint.contributedCents)}
              </strong>
            </span>
            <span className="text-emerald-700 dark:text-emerald-400">
              Rendimentos:{' '}
              <strong className="font-semibold">
                +{formatBRL(activePoint.interestCents)}
              </strong>
            </span>
          </div>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Gráfico de projeção: ${label}`}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoveredIndex(null)}
        className="h-auto w-full select-none"
      >
        <defs>
          <linearGradient
            id="projection-accent-fill"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0.02" />
          </linearGradient>
          <linearGradient
            id="projection-contributed-fill"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.03" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => (
          <g key={tick.cents}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={tick.y + 3.5}
              textAnchor="end"
              className="fill-slate-400 text-[10px] dark:fill-slate-500"
            >
              {formatAxisBRL(tick.cents)}
            </text>
          </g>
        ))}

        {xTicks.map((month) => {
          const x = xForMonth(month)
          return (
            <text
              key={month}
              x={x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] dark:fill-slate-500"
            >
              {formatMonthTick(month, totalMonths)}
            </text>
          )
        })}

        {balanceAreaPath !== '' ? (
          <path d={balanceAreaPath} fill="url(#projection-accent-fill)" />
        ) : null}
        {contributedAreaPath !== '' ? (
          <path
            d={contributedAreaPath}
            fill="url(#projection-contributed-fill)"
          />
        ) : null}

        {goalCents !== null && goalCents > 0 ? (
          <g>
            <line
              x1={padLeft}
              y1={yForCents(goalCents)}
              x2={width - padRight}
              y2={yForCents(goalCents)}
              className="stroke-amber-600 dark:stroke-amber-400"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={width - padRight - 4}
              y={Math.max(padTop + 10, yForCents(goalCents) - 5)}
              textAnchor="end"
              className="fill-amber-700 text-[10px] font-medium dark:fill-amber-400"
            >
              Meta: {formatBRL(goalCents)}
            </text>
          </g>
        ) : null}

        {contributedLinePath !== '' ? (
          <path
            d={contributedLinePath}
            fill="none"
            className="stroke-slate-500 dark:stroke-slate-400"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />
        ) : null}

        {balanceLinePath !== '' ? (
          <path
            d={balanceLinePath}
            fill="none"
            stroke={accentHex}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {activePoint !== undefined ? (
          <g>
            <line
              x1={xForMonth(activePoint.month)}
              y1={padTop}
              x2={xForMonth(activePoint.month)}
              y2={padTop + plotHeight}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={xForMonth(activePoint.month)}
              cy={yForCents(activePoint.contributedCents)}
              r="3.5"
              className="fill-white stroke-slate-500 dark:fill-slate-900 dark:stroke-slate-400"
              strokeWidth="2"
            />
            <circle
              cx={xForMonth(activePoint.month)}
              cy={yForCents(activePoint.balanceCents)}
              r="4.5"
              className="fill-white dark:fill-slate-900"
              stroke={accentHex}
              strokeWidth="2.5"
            />
          </g>
        ) : null}
      </svg>
    </div>
  )
}
