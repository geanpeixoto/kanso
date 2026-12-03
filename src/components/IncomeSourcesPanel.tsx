import { GripVertical, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  formatBRL,
  formatBRLNumber,
  parseBRLInput,
} from '../domain/format'
import type { IncomeSource } from '../domain/types'

interface IncomeSourcesPanelProps {
  readonly incomeSources: readonly IncomeSource[]
  readonly totalIncomeCents: number
  readonly onToggle: (incomeSourceId: string) => void
  readonly onUpdateAmount: (incomeSourceId: string, amountCents: number) => void
  readonly onRename: (incomeSourceId: string, name: string) => void
  readonly onAdd: (name: string, amountCents: number) => void
  readonly onRemove: (incomeSourceId: string) => void
  readonly onReorder: (fromId: string, toId: string) => void
}

interface IncomeSourceRowProps {
  readonly source: IncomeSource
  readonly canRemove: boolean
  readonly isDragging: boolean
  readonly isDropTarget: boolean
  readonly onDragStart: (incomeSourceId: string) => void
  readonly onDragOver: (incomeSourceId: string) => void
  readonly onDrop: (incomeSourceId: string) => void
  readonly onDragEnd: () => void
  readonly onToggle: (incomeSourceId: string) => void
  readonly onUpdateAmount: (incomeSourceId: string, amountCents: number) => void
  readonly onRename: (incomeSourceId: string, name: string) => void
  readonly onRemove: (incomeSourceId: string) => void
}

function IncomeSourceRow({
  source,
  canRemove,
  isDragging,
  isDropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onToggle,
  onUpdateAmount,
  onRename,
  onRemove,
}: IncomeSourceRowProps) {
  const [amountDraft, setAmountDraft] = useState<string | null>(null)
  const [dragHandleActive, setDragHandleActive] = useState(false)

  const commitAmount = (): void => {
    if (amountDraft === null) {
      return
    }
    const parsed = parseBRLInput(amountDraft)
    setAmountDraft(null)
    if (parsed !== null && parsed !== source.amountCents) {
      onUpdateAmount(source.id, parsed)
    }
  }

  return (
    <div
      draggable={dragHandleActive}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', source.id)
        onDragStart(source.id)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        onDragOver(source.id)
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop(source.id)
        setDragHandleActive(false)
      }}
      onDragEnd={() => {
        setDragHandleActive(false)
        onDragEnd()
      }}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
        isDragging ? 'opacity-45' : ''
      } ${
        isDropTarget
          ? 'border-teal-500 bg-teal-50/40 dark:border-teal-400 dark:bg-teal-950/40'
          : source.active
            ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            : 'border-dashed border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40'
      }`}
    >
      <div className="flex min-w-[180px] flex-1 items-center gap-2.5">
        <button
          type="button"
          onPointerDown={() => setDragHandleActive(true)}
          onPointerUp={() => setDragHandleActive(false)}
          onPointerCancel={() => setDragHandleActive(false)}
          aria-label={`Arrastar para reordenar ${source.name}`}
          title="Arrastar para reordenar"
          className="cursor-grab rounded p-0.5 text-slate-300 transition-colors hover:text-slate-500 active:cursor-grabbing dark:text-slate-600 dark:hover:text-slate-400"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={source.active}
          aria-label={`Ativar ou desativar ${source.name}`}
          onClick={() => onToggle(source.id)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 ${
            source.active
              ? 'bg-teal-700 dark:bg-teal-600'
              : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
              source.active ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>

        <input
          type="text"
          value={source.name}
          onChange={(event) => onRename(source.id, event.target.value)}
          aria-label="Nome da fonte de renda"
          className={`min-w-0 flex-1 bg-transparent text-sm font-medium outline-none focus:rounded focus:bg-slate-100 focus:px-1.5 dark:focus:bg-slate-800 ${
            source.active
              ? 'text-slate-900 dark:text-slate-100'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        />
      </div>

      <div className="flex items-center gap-2">
        <div
          className={`flex items-center rounded-md border bg-white px-2.5 py-1 text-sm dark:bg-slate-950/70 ${
            source.active
              ? 'border-slate-200 text-slate-900 dark:border-slate-700/80 dark:text-slate-100'
              : 'border-slate-200/70 text-slate-400 dark:border-slate-800 dark:text-slate-500'
          }`}
        >
          <span className="mr-1 text-xs text-slate-400 dark:text-slate-500">
            R$
          </span>
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Valor de ${source.name}`}
            value={
              amountDraft !== null
                ? amountDraft
                : formatBRLNumber(source.amountCents)
            }
            onFocus={() => setAmountDraft(formatBRLNumber(source.amountCents))}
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
            className="w-24 bg-transparent text-right font-semibold tabular-nums outline-none"
          />
        </div>

        <button
          type="button"
          disabled={!canRemove}
          onClick={() => onRemove(source.id)}
          aria-label={`Remover ${source.name}`}
          title={
            canRemove
              ? 'Remover fonte de renda'
              : 'Mantenha ao menos uma fonte de renda'
          }
          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function IncomeSourcesPanel({
  incomeSources,
  totalIncomeCents,
  onToggle,
  onUpdateAmount,
  onRename,
  onAdd,
  onRemove,
  onReorder,
}: IncomeSourcesPanelProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)

  const handleAddSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const parsed = parseBRLInput(newAmount)
    if (parsed === null) {
      return
    }
    onAdd(newName.trim() === '' ? 'Renda extra' : newName.trim(), parsed)
    setNewName('')
    setNewAmount('')
    setIsAdding(false)
  }

  return (
    <section
      aria-label="Fontes de Renda"
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Fontes de Renda
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ligue ou desligue rendas para simular cenários (ex.: renda extra ou bônus).
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Renda Total ativa
          </div>
          <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {formatBRL(totalIncomeCents)}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {incomeSources.map((source) => (
          <IncomeSourceRow
            key={source.id}
            source={source}
            canRemove={incomeSources.length > 1}
            isDragging={draggingId === source.id}
            isDropTarget={
              dropTargetId === source.id &&
              draggingId !== null &&
              draggingId !== source.id
            }
            onDragStart={(id) => setDraggingId(id)}
            onDragOver={(id) => {
              if (draggingId !== null && id !== dropTargetId) {
                setDropTargetId(id)
              }
            }}
            onDrop={(targetId) => {
              if (draggingId !== null && draggingId !== targetId) {
                onReorder(draggingId, targetId)
              }
              setDraggingId(null)
              setDropTargetId(null)
            }}
            onDragEnd={() => {
              setDraggingId(null)
              setDropTargetId(null)
            }}
            onToggle={onToggle}
            onUpdateAmount={onUpdateAmount}
            onRename={onRename}
            onRemove={onRemove}
          />
        ))}
      </div>

      {isAdding ? (
        <form
          onSubmit={handleAddSubmit}
          className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-teal-200 bg-teal-50/40 p-2.5 dark:border-teal-800/60 dark:bg-teal-950/30"
        >
          <input
            type="text"
            placeholder="Nome (ex.: Freelance)"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            className="min-w-[160px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-600 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
          />
          <div className="flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100">
            <span className="mr-1 text-xs text-slate-400 dark:text-slate-500">
              R$
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={newAmount}
              onChange={(event) => setNewAmount(event.target.value)}
              className="w-24 bg-transparent text-right font-medium tabular-nums outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Adicionar
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false)
              setNewName('')
              setNewAmount('')
            }}
            className="rounded-md px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar fonte de renda
        </button>
      )}
    </section>
  )
}
