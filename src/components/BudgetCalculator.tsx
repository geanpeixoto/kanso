import { Link } from '@tanstack/react-router'
import { AlertCircle, ArrowRight, Plus, X } from 'lucide-react'
import { useState } from 'react'
import {
  addBucket,
  addIncomeSource,
  changeBucketColor,
  changeBucketKind,
  clearBucketFormula,
  getBucketBounds,
  getBucketsTotalByKindCents,
  getLockedSumCents,
  getTotalIncomeCents,
  moveBucketToKind,
  removeBucket,
  removeIncomeSource,
  renameBucket,
  renameIncomeSource,
  reorderBuckets,
  reorderIncomeSources,
  setBucketFormula,
  toggleBucketLockMode,
  toggleIncomeSource,
  updateBucketAmount,
  updateBucketPercent,
  updateIncomeSourceAmount,
} from '../domain/allocator'
import { formatBRL, formatPercent } from '../domain/format'
import {
  formatFormulaForDisplay,
  getFormulaReferences,
} from '../domain/formula'
import type { Bucket, BucketKind } from '../domain/types'
import { AllocationBar } from './AllocationBar'
import { BucketRow } from './BucketRow'
import { IncomeSourcesPanel } from './IncomeSourcesPanel'
import { usePlan } from './PlanContext'

export function BudgetCalculator() {
  const { plan, errorMessage, applyResult, clearError } = usePlan()
  const [addingKind, setAddingKind] = useState<BucketKind | null>(null)
  const [newBucketName, setNewBucketName] = useState('')
  const [draggingBucketId, setDraggingBucketId] = useState<string | null>(null)
  const [dropTargetBucketId, setDropTargetBucketId] = useState<string | null>(
    null,
  )
  const [dropTargetKind, setDropTargetKind] = useState<BucketKind | null>(null)

  const totalIncomeCents = getTotalIncomeCents(plan.incomeSources)
  const lockedSumCents = getLockedSumCents(plan.buckets)

  const expenseBuckets = plan.buckets.filter(
    (bucket) => bucket.kind === 'expense',
  )
  const savingsBuckets = plan.buckets.filter(
    (bucket) => bucket.kind === 'savings',
  )
  const expenseSumCents = getBucketsTotalByKindCents(plan.buckets, 'expense')
  const savingsSumCents = getBucketsTotalByKindCents(plan.buckets, 'savings')

  const draggingBucket =
    draggingBucketId !== null
      ? plan.buckets.find((bucket) => bucket.id === draggingBucketId) ?? null
      : null

  const resetDragState = (): void => {
    setDraggingBucketId(null)
    setDropTargetBucketId(null)
    setDropTargetKind(null)
  }

  const handleDropOnBucket = (targetBucket: Bucket): void => {
    if (draggingBucketId !== null && draggingBucketId !== targetBucket.id) {
      if (draggingBucket !== null && draggingBucket.kind !== targetBucket.kind) {
        applyResult(
          moveBucketToKind({
            plan,
            bucketId: draggingBucketId,
            kind: targetBucket.kind,
            targetBucketId: targetBucket.id,
          }),
        )
      } else {
        applyResult(
          reorderBuckets({
            plan,
            fromId: draggingBucketId,
            toId: targetBucket.id,
          }),
        )
      }
    }
    resetDragState()
  }

  const handleDropOnSection = (kind: BucketKind): void => {
    if (
      draggingBucketId !== null &&
      draggingBucket !== null &&
      draggingBucket.kind !== kind
    ) {
      applyResult(
        moveBucketToKind({
          plan,
          bucketId: draggingBucketId,
          kind,
        }),
      )
    }
    resetDragState()
  }

  const handleAddBucketSubmit = (
    event: React.FormEvent<HTMLFormElement>,
    kind: BucketKind,
  ): void => {
    event.preventDefault()
    applyResult(addBucket({ plan, name: newBucketName, kind }))
    setNewBucketName('')
    setAddingKind(null)
  }

  const renderSection = (config: {
    readonly kind: BucketKind
    readonly title: string
    readonly subtitle: string
    readonly emptyText: string
    readonly addLabel: string
    readonly placeholder: string
    readonly buckets: readonly Bucket[]
    readonly subtotalCents: number
    readonly showProjectionsLink?: boolean
  }) => {
    const isSectionDropActive =
      dropTargetKind === config.kind &&
      draggingBucket !== null &&
      draggingBucket.kind !== config.kind

    return (
      <section
        aria-label={config.title}
        onDragOver={(event) => {
          if (draggingBucket !== null && draggingBucket.kind !== config.kind) {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            if (dropTargetKind !== config.kind) {
              setDropTargetKind(config.kind)
            }
          }
        }}
        onDragLeave={(event) => {
          const related = event.relatedTarget
          if (!(related instanceof Node) || !event.currentTarget.contains(related)) {
            if (dropTargetKind === config.kind) {
              setDropTargetKind(null)
            }
          }
        }}
        onDrop={(event) => {
          event.preventDefault()
          handleDropOnSection(config.kind)
        }}
        className={`rounded-xl border bg-white transition-colors dark:bg-slate-900 ${
          isSectionDropActive
            ? 'border-teal-500 ring-2 ring-teal-500/30 dark:border-teal-400 dark:ring-teal-400/30'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {config.title} ({config.buckets.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {config.subtitle}
            </p>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatBRL(config.subtotalCents)}
            </div>
            <div className="text-xs text-slate-400 dark:text-slate-500">
              {formatPercent(config.subtotalCents, totalIncomeCents)} da renda
            </div>
          </div>
        </div>

        {config.buckets.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {config.buckets.map((bucket) => {
              const usedColorsByOthers = new Set(
                plan.buckets
                  .filter((other) => other.id !== bucket.id)
                  .map((other) => other.color),
              )
              return (
                <BucketRow
                  key={bucket.id}
                  bucket={bucket}
                  totalIncomeCents={totalIncomeCents}
                  bounds={getBucketBounds(plan, bucket.id)}
                  formulaDisplay={
                    bucket.lock.kind === 'formula'
                      ? formatFormulaForDisplay({
                          plan,
                          expression: bucket.lock.expression,
                        })
                      : null
                  }
                  formulaReferences={getFormulaReferences({
                    plan,
                    scope: {
                      kind: 'bucket',
                      bucketId: bucket.id,
                      bucketKind: bucket.kind,
                    },
                  })}
                  usedColorsByOthers={usedColorsByOthers}
                  isDragging={draggingBucketId === bucket.id}
                  isDropTarget={
                    dropTargetBucketId === bucket.id &&
                    draggingBucketId !== null &&
                    draggingBucketId !== bucket.id
                  }
                  onDragStart={(id) => setDraggingBucketId(id)}
                  onDragOver={(id) => {
                    if (
                      draggingBucketId !== null &&
                      id !== dropTargetBucketId
                    ) {
                      setDropTargetBucketId(id)
                    }
                  }}
                  onDrop={() => handleDropOnBucket(bucket)}
                  onDragEnd={resetDragState}
                  onUpdateAmount={(bucketId, targetAmountCents) =>
                    applyResult(
                      updateBucketAmount({
                        plan,
                        bucketId,
                        targetAmountCents,
                      }),
                    )
                  }
                  onUpdatePercent={(bucketId, targetPercent) =>
                    applyResult(
                      updateBucketPercent({ plan, bucketId, targetPercent }),
                    )
                  }
                  onToggleLockMode={(bucketId, mode) =>
                    applyResult(
                      toggleBucketLockMode({ plan, bucketId, mode }),
                    )
                  }
                  onSetFormula={(bucketId, rawInput) => {
                    const result = setBucketFormula({
                      plan,
                      bucketId,
                      rawInput,
                    })
                    applyResult(result)
                    return result.ok
                  }}
                  onClearFormula={(bucketId) =>
                    applyResult(clearBucketFormula({ plan, bucketId }))
                  }
                  onRename={(bucketId, name) =>
                    applyResult(renameBucket({ plan, bucketId, name }))
                  }
                  onChangeColor={(bucketId, color) =>
                    applyResult(changeBucketColor({ plan, bucketId, color }))
                  }
                  onMoveToKind={(bucketId, kind) =>
                    applyResult(changeBucketKind({ plan, bucketId, kind }))
                  }
                  onRemove={(bucketId) =>
                    applyResult(removeBucket({ plan, bucketId }))
                  }
                />
              )
            })}
          </div>
        ) : (
          <div className="px-5 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            {config.emptyText}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
          {addingKind === config.kind ? (
            <form
              onSubmit={(event) => handleAddBucketSubmit(event, config.kind)}
              className="flex w-full flex-wrap items-center gap-2"
            >
              <input
                type="text"
                autoFocus
                placeholder={config.placeholder}
                value={newBucketName}
                onChange={(event) => setNewBucketName(event.target.value)}
                className="min-w-[220px] flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-600 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              <button
                type="submit"
                className="rounded-md bg-teal-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Adicionar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingKind(null)
                  setNewBucketName('')
                }}
                className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAddingKind(config.kind)
                  setNewBucketName('')
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
              >
                <Plus className="h-4 w-4" />
                {config.addLabel}
              </button>

              {config.showProjectionsLink && config.buckets.length > 0 ? (
                <Link
                  to="/projecoes"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
                >
                  <span>Simular projeções</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </>
          )}
        </div>
      </section>
    )
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Orçamento mensal
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Altere qualquer valor ou percentual — os itens livres de Despesas e
          Caixinhas se reequilibram automaticamente mantendo 100% da renda
          alocada.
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
        <div className="space-y-5">
          <IncomeSourcesPanel
            incomeSources={plan.incomeSources}
            totalIncomeCents={totalIncomeCents}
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

          {renderSection({
            kind: 'expense',
            title: 'Despesas',
            subtitle:
              'Contas fixas, gastos do dia a dia e valores livres do mês.',
            emptyText:
              'Nenhuma despesa cadastrada. Adicione uma abaixo ou arraste um item para cá.',
            addLabel: 'Adicionar despesa',
            placeholder: 'Nome da nova despesa (ex.: Aluguel, Mercado)',
            buckets: expenseBuckets,
            subtotalCents: expenseSumCents,
          })}

          {renderSection({
            kind: 'savings',
            title: 'Caixinhas',
            subtitle:
              'Valores destinados a acúmulo de capital, reservas e objetivos.',
            emptyText:
              'Nenhuma caixinha cadastrada. Adicione uma abaixo ou arraste um item para cá.',
            addLabel: 'Adicionar caixinha',
            placeholder: 'Nome da nova caixinha (ex.: Carro, Reforma)',
            buckets: savingsBuckets,
            subtotalCents: savingsSumCents,
            showProjectionsLink: true,
          })}
        </div>

        <AllocationBar
          buckets={plan.buckets}
          totalIncomeCents={totalIncomeCents}
          lockedSumCents={lockedSumCents}
        />
      </div>
    </main>
  )
}
