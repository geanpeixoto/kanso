import {
  ArrowRightLeft,
  Calculator,
  Check,
  GripVertical,
  Lock,
  LockOpen,
  MoreVertical,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  formatBRL,
  formatBRLNumber,
  getPercentValue,
  parseBRLInput,
  parsePercentInput,
} from '../domain/format'
import type { FormulaReferenceOption } from '../domain/formula'
import {
  BUCKET_COLORS,
  type Bucket,
  type BucketBounds,
  type BucketColor,
  type BucketKind,
} from '../domain/types'
import { BUCKET_COLOR_MAP } from './bucketColors'
import { FormulaInput } from './FormulaInput'
import { useTheme } from './ThemeContext'

interface BucketRowProps {
  readonly bucket: Bucket
  readonly totalIncomeCents: number
  readonly bounds: BucketBounds
  readonly formulaDisplay: string | null
  readonly formulaReferences: readonly FormulaReferenceOption[]
  readonly usedColorsByOthers: ReadonlySet<BucketColor>
  readonly isDragging: boolean
  readonly isDropTarget: boolean
  readonly onDragStart: (bucketId: string) => void
  readonly onDragOver: (bucketId: string) => void
  readonly onDrop: (bucketId: string) => void
  readonly onDragEnd: () => void
  readonly onUpdateAmount: (bucketId: string, amountCents: number) => void
  readonly onUpdatePercent: (bucketId: string, percent: number) => void
  readonly onToggleLockMode: (
    bucketId: string,
    mode: 'amount' | 'percent',
  ) => void
  readonly onSetFormula: (bucketId: string, rawInput: string) => boolean
  readonly onClearFormula: (bucketId: string) => void
  readonly onRename: (bucketId: string, name: string) => void
  readonly onChangeColor: (bucketId: string, color: BucketColor) => void
  readonly onMoveToKind: (bucketId: string, kind: BucketKind) => void
  readonly onRemove: (bucketId: string) => void
}

export function BucketRow({
  bucket,
  totalIncomeCents,
  bounds,
  formulaDisplay,
  formulaReferences,
  usedColorsByOthers,
  isDragging,
  isDropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onUpdateAmount,
  onUpdatePercent,
  onToggleLockMode,
  onSetFormula,
  onClearFormula,
  onRename,
  onChangeColor,
  onMoveToKind,
  onRemove,
}: BucketRowProps) {
  const [amountDraft, setAmountDraft] = useState<string | null>(null)
  const [percentDraft, setPercentDraft] = useState<string | null>(null)
  const [editingNewFormula, setEditingNewFormula] = useState(false)
  const [formulaDraft, setFormulaDraft] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const [dragHandleActive, setDragHandleActive] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const colorPickerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen && !colorPickerOpen) {
      return
    }
    const handlePointerDown = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) {
        return
      }
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false)
      }
      if (
        colorPickerOpen &&
        colorPickerRef.current &&
        !colorPickerRef.current.contains(target)
      ) {
        setColorPickerOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setColorPickerOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen, colorPickerOpen])

  const { resolvedTheme } = useTheme()
  const color = BUCKET_COLOR_MAP[bucket.color]
  const accentHex = resolvedTheme === 'dark' ? color.darkHex : color.hex
  const isAmountLocked = bucket.lock.kind === 'amount'
  const isPercentLocked = bucket.lock.kind === 'percent'
  const isFormulaLocked = bucket.lock.kind === 'formula'
  const isLocked = isAmountLocked || isPercentLocked || isFormulaLocked
  const showFormulaInput = isFormulaLocked || editingNewFormula
  const targetKind: BucketKind =
    bucket.kind === 'expense' ? 'savings' : 'expense'
  const moveKindLabel =
    bucket.kind === 'expense'
      ? 'Mover para Caixinhas'
      : 'Mover para Despesas'
  const kindNoun = bucket.kind === 'expense' ? 'despesa' : 'caixinha'

  const openFormulaInput = (): void => {
    setFormulaDraft(formulaDisplay ?? '')
    setEditingNewFormula(true)
  }

  const commitFormula = (raw: string): void => {
    const trimmed = raw.trim()
    if (trimmed === '') {
      setFormulaDraft(null)
      if (!isFormulaLocked) {
        setEditingNewFormula(false)
      }
      return
    }
    if (isFormulaLocked && formulaDisplay !== null && trimmed === formulaDisplay) {
      setFormulaDraft(null)
      setEditingNewFormula(false)
      return
    }
    const ok = onSetFormula(bucket.id, trimmed)
    if (ok) {
      setFormulaDraft(null)
      setEditingNewFormula(false)
    }
  }

  const cancelFormula = (): void => {
    setFormulaDraft(null)
    if (!isFormulaLocked) {
      setEditingNewFormula(false)
    }
  }

  const currentPercent = getPercentValue(bucket.amountCents, totalIncomeCents)
  const formattedPercentInput = (Math.round(currentPercent * 10) / 10)
    .toString()
    .replace('.', ',')
  const annualCents = bucket.amountCents * 12

  const commitAmount = (): void => {
    if (amountDraft === null) {
      return
    }
    const parsed = parseBRLInput(amountDraft)
    setAmountDraft(null)
    if (parsed !== null && parsed !== bucket.amountCents) {
      onUpdateAmount(bucket.id, parsed)
    }
  }

  const commitPercent = (): void => {
    if (percentDraft === null) {
      return
    }
    const parsed = parsePercentInput(percentDraft)
    setPercentDraft(null)
    if (parsed !== null) {
      onUpdatePercent(bucket.id, parsed)
    }
  }

  const sliderMax = totalIncomeCents > 0 ? totalIncomeCents : 100
  const fillRatio =
    totalIncomeCents > 0
      ? Math.min(100, (bucket.amountCents / totalIncomeCents) * 100)
      : 0
  const reachableRatio =
    totalIncomeCents > 0
      ? Math.min(100, (bounds.maxCents / totalIncomeCents) * 100)
      : 0

  const sliderStyle = {
    '--slider-accent': accentHex,
    background: `linear-gradient(to right, ${accentHex} 0%, ${accentHex} ${fillRatio}%, var(--slider-track-reachable) ${fillRatio}%, var(--slider-track-reachable) ${reachableRatio}%, var(--slider-track-unreachable) ${reachableRatio}%, var(--slider-track-unreachable) 100%)`,
  } satisfies CSSProperties & { readonly '--slider-accent': string }

  return (
    <div
      draggable={dragHandleActive}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', bucket.id)
        onDragStart(bucket.id)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        onDragOver(bucket.id)
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop(bucket.id)
        setDragHandleActive(false)
      }}
      onDragEnd={() => {
        setDragHandleActive(false)
        onDragEnd()
      }}
      className={`px-4 py-4 transition-colors sm:px-5 ${
        isDragging ? 'opacity-45' : ''
      } ${
        isDropTarget
          ? 'bg-teal-50/50 ring-2 ring-inset ring-teal-600/50 dark:bg-teal-950/40 dark:ring-teal-400/50'
          : isLocked
            ? 'bg-slate-50/70 dark:bg-slate-800/35'
            : 'bg-white dark:bg-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-[200px] flex-1 items-start gap-2.5">
          <button
            type="button"
            onPointerDown={() => setDragHandleActive(true)}
            onPointerUp={() => setDragHandleActive(false)}
            onPointerCancel={() => setDragHandleActive(false)}
            aria-label={`Arrastar para reordenar ${bucket.name}`}
            title="Arrastar para reordenar"
            className="mt-0.5 -ml-1 cursor-grab rounded p-0.5 text-slate-300 transition-colors hover:text-slate-500 active:cursor-grabbing dark:text-slate-600 dark:hover:text-slate-400"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div ref={colorPickerRef} className="relative mt-1 shrink-0">
            <button
              type="button"
              onClick={() => setColorPickerOpen((prev) => !prev)}
              aria-haspopup="true"
              aria-expanded={colorPickerOpen}
              aria-label={`Alterar cor de ${bucket.name} (atual: ${color.label})`}
              title={`Cor: ${color.label} (clique para alterar)`}
              className="flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
            >
              <span
                className={`h-3.5 w-3.5 rounded-full ring-2 ring-white shadow-xs dark:ring-slate-900 ${color.dotClass}`}
              />
            </button>

            {colorPickerOpen ? (
              <div
                role="listbox"
                aria-label={`Escolher cor para ${bucket.name}`}
                className="absolute left-0 z-20 mt-1.5 w-max rounded-lg border border-slate-200 bg-white p-2.5 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/60"
              >
                <div className="grid grid-cols-4 gap-2">
                  {BUCKET_COLORS.map((swatchKey) => {
                    const swatch = BUCKET_COLOR_MAP[swatchKey]
                    const selected = swatchKey === bucket.color
                    const usedByOther =
                      !selected && usedColorsByOthers.has(swatchKey)
                    return (
                      <button
                        key={swatchKey}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        aria-label={
                          usedByOther
                            ? `${swatch.label} (já utilizada)`
                            : swatch.label
                        }
                        title={
                          usedByOther
                            ? `${swatch.label} (já utilizada em outra caixinha)`
                            : swatch.label
                        }
                        onClick={() => {
                          onChangeColor(bucket.id, swatchKey)
                          setColorPickerOpen(false)
                        }}
                        className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110 ${swatch.dotClass} ${
                          selected
                            ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-slate-100 dark:ring-offset-slate-900'
                            : usedByOther
                              ? 'opacity-55 hover:opacity-100'
                              : ''
                        }`}
                      >
                        {selected ? (
                          <Check className="h-3.5 w-3.5 text-white dark:text-slate-950" />
                        ) : usedByOther ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-950" />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
                {usedColorsByOthers.size > 0 ? (
                  <div className="mt-2 flex items-center gap-1.5 border-t border-slate-100 pt-1.5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                    <span className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-slate-400/70 dark:bg-slate-600">
                      <span className="h-1 w-1 rounded-full bg-white dark:bg-slate-950" />
                    </span>
                    <span>Já utilizada</span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={bucket.name}
              onChange={(event) => onRename(bucket.id, event.target.value)}
              aria-label={`Nome da ${kindNoun}`}
              className="w-full bg-transparent text-sm font-semibold text-slate-900 outline-none focus:rounded focus:bg-slate-100 focus:px-1.5 dark:text-slate-100 dark:focus:bg-slate-800"
            />
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500 dark:text-slate-400">
              {isFormulaLocked ? (
                <span className="inline-flex items-center gap-1 font-medium text-violet-700 tabular-nums dark:text-violet-400">
                  <Calculator className="h-3 w-3 shrink-0" />
                  <span>
                    {formatBRL(bucket.amountCents)}/mês ({formattedPercentInput}
                    %)
                  </span>
                </span>
              ) : null}
              <span className="tabular-nums">{formatBRL(annualCents)}/ano</span>
              {isAmountLocked ? (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                  <Lock className="h-3 w-3" />
                  Valor fixo
                </span>
              ) : null}
              {isPercentLocked ? (
                <span className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-400">
                  <Lock className="h-3 w-3" />
                  % fixo
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showFormulaInput ? (
            <div className="w-60 sm:w-68">
              <FormulaInput
                value={formulaDraft ?? formulaDisplay ?? ''}
                onChange={(next) => setFormulaDraft(next)}
                onCommit={commitFormula}
                onCancel={cancelFormula}
                autoFocus={editingNewFormula}
                references={formulaReferences}
                placeholder="Ex.: @LivreSeu * 1,5"
                ariaLabel={`Fórmula de ${bucket.name}`}
                prefix={
                  <span className="mr-1.5 font-mono text-xs font-semibold text-violet-700 dark:text-violet-400">
                    =
                  </span>
                }
                containerClassName="border-violet-300 bg-violet-50/40 py-1 dark:border-violet-700/70 dark:bg-violet-950/40"
                inputClassName="font-mono text-xs font-medium text-violet-950 dark:text-violet-200"
              />
            </div>
          ) : (
            <>
              <div
                className={`flex items-center rounded-md border py-1 pr-1 pl-2.5 text-sm transition-colors focus-within:border-teal-600 dark:focus-within:border-teal-500 ${
                  isAmountLocked
                    ? 'border-amber-300 bg-amber-50/50 dark:border-amber-700/70 dark:bg-amber-950/35'
                    : 'border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-950/70'
                }`}
              >
                <span className="mr-1 text-xs text-slate-400 dark:text-slate-500">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={!bounds.canChange}
                  aria-label={`Valor em reais de ${bucket.name}`}
                  value={
                    amountDraft !== null
                      ? amountDraft
                      : formatBRLNumber(bucket.amountCents)
                  }
                  onFocus={() =>
                    setAmountDraft(formatBRLNumber(bucket.amountCents))
                  }
                  onChange={(event) => setAmountDraft(event.target.value)}
                  onBlur={commitAmount}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur()
                    } else if (event.key === 'Escape') {
                      setAmountDraft(null)
                      event.currentTarget.blur()
                    }
                  }}
                  className="w-22 bg-transparent text-right font-semibold text-slate-900 tabular-nums outline-none disabled:cursor-not-allowed disabled:text-slate-400 dark:text-slate-100 dark:disabled:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => onToggleLockMode(bucket.id, 'amount')}
                  aria-pressed={isAmountLocked}
                  aria-label={
                    isAmountLocked
                      ? `Desbloquear valor em reais de ${bucket.name}`
                      : `Bloquear valor em reais de ${bucket.name}`
                  }
                  title={
                    isAmountLocked
                      ? 'Valor em R$ travado (clique para desbloquear)'
                      : 'Travar valor em R$ (desbloqueia % se estiver travado)'
                  }
                  className={`ml-1.5 rounded p-1 transition-colors ${
                    isAmountLocked
                      ? 'bg-amber-100 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-900/60 dark:text-amber-300 dark:hover:bg-amber-900'
                      : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  {isAmountLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <LockOpen className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <div
                className={`flex items-center rounded-md border py-1 pr-1 pl-2.5 text-sm transition-colors focus-within:border-teal-600 dark:focus-within:border-teal-500 ${
                  isPercentLocked
                    ? 'border-indigo-300 bg-indigo-50/50 dark:border-indigo-700/70 dark:bg-indigo-950/35'
                    : 'border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-950/70'
                }`}
              >
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={!bounds.canChange || totalIncomeCents <= 0}
                  aria-label={`Percentual de ${bucket.name}`}
                  value={
                    percentDraft !== null ? percentDraft : formattedPercentInput
                  }
                  onFocus={() => setPercentDraft(formattedPercentInput)}
                  onChange={(event) => setPercentDraft(event.target.value)}
                  onBlur={commitPercent}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur()
                    } else if (event.key === 'Escape') {
                      setPercentDraft(null)
                      event.currentTarget.blur()
                    }
                  }}
                  className="w-11 bg-transparent text-right font-medium text-slate-700 tabular-nums outline-none disabled:cursor-not-allowed disabled:text-slate-400 dark:text-slate-200 dark:disabled:text-slate-600"
                />
                <span className="ml-0.5 text-xs text-slate-400 dark:text-slate-500">
                  %
                </span>
                <button
                  type="button"
                  onClick={() => onToggleLockMode(bucket.id, 'percent')}
                  aria-pressed={isPercentLocked}
                  aria-label={
                    isPercentLocked
                      ? `Desbloquear porcentagem de ${bucket.name}`
                      : `Bloquear porcentagem de ${bucket.name}`
                  }
                  title={
                    isPercentLocked
                      ? 'Porcentagem travada (clique para desbloquear)'
                      : 'Travar porcentagem (desbloqueia valor em R$ se estiver travado)'
                  }
                  className={`ml-1.5 rounded p-1 transition-colors ${
                    isPercentLocked
                      ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200/80 dark:bg-indigo-900/60 dark:text-indigo-300 dark:hover:bg-indigo-900'
                      : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  {isPercentLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <LockOpen className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </>
          )}

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Mais ações para ${bucket.name}`}
              title="Mais ações"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:outline-teal-400"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-slate-200 bg-white py-1 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/60"
              >
                {isFormulaLocked ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onClearFormula(bucket.id)
                      setFormulaDraft(null)
                      setEditingNewFormula(false)
                      setMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    <span>Converter para valor manual</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      openFormulaInput()
                      setMenuOpen(false)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Calculator className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span>Usar valor calculado</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onMoveToKind(bucket.id, targetKind)
                    setMenuOpen(false)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                  <span>{moveKindLabel}</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onRemove(bucket.id)
                    setMenuOpen(false)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Excluir</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-3 pl-11">
        <input
          type="range"
          min={0}
          max={sliderMax}
          step={5000}
          disabled={!bounds.canChange || totalIncomeCents <= 0}
          value={bucket.amountCents}
          onChange={(event) => {
            const nextValue = Number(event.target.value)
            const clamped = Math.min(nextValue, bounds.maxCents)
            onUpdateAmount(bucket.id, clamped)
          }}
          aria-label={`Ajustar valor de ${bucket.name}`}
          style={sliderStyle}
          className="bucket-slider w-full"
        />
      </div>
    </div>
  )
}
