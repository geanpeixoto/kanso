import { AtSign } from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { formatBRL } from '../domain/format'
import type {
  FormulaReferenceGroup,
  FormulaReferenceOption,
} from '../domain/formula'

interface FormulaInputProps {
  readonly value: string
  readonly onChange: (next: string) => void
  readonly onCommit: (currentValue: string) => void
  readonly onCancel?: () => void
  readonly references: readonly FormulaReferenceOption[]
  readonly placeholder?: string
  readonly ariaLabel: string
  readonly autoFocus?: boolean
  readonly showAtButton?: boolean
  readonly commitOnBlur?: boolean
  readonly prefix?: ReactNode
  readonly containerClassName?: string
  readonly inputClassName?: string
}

const GROUP_ORDER: readonly FormulaReferenceGroup[] = [
  'Totais',
  'Fontes de renda',
  'Despesas',
  'Caixinhas',
]

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

interface ActiveMention {
  readonly startIndex: number
  readonly endIndex: number
  readonly query: string
}

function findActiveMention(
  text: string,
  cursor: number,
): ActiveMention | null {
  const beforeCursor = text.slice(0, cursor)
  const match = /@([A-Za-z0-9_]*)$/.exec(beforeCursor)
  if (match === null) {
    return null
  }
  return {
    startIndex: match.index,
    endIndex: cursor,
    query: match[1] ?? '',
  }
}

export function FormulaInput({
  value,
  onChange,
  onCommit,
  onCancel,
  references,
  placeholder,
  ariaLabel,
  autoFocus = false,
  showAtButton = true,
  commitOnBlur = true,
  prefix,
  containerClassName = '',
  inputClassName = '',
}: FormulaInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [cursor, setCursor] = useState<number>(value.length)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const activeMention = useMemo(
    () => findActiveMention(value, cursor),
    [value, cursor],
  )

  const filteredReferences = useMemo(() => {
    if (!dropdownOpen) {
      return []
    }
    const query = normalizeSearch(activeMention?.query ?? '')
    if (query === '') {
      return references
    }
    return references.filter(
      (option) =>
        normalizeSearch(option.token).includes(query) ||
        normalizeSearch(option.label).includes(query),
    )
  }, [dropdownOpen, activeMention, references])

  const groupedReferences = useMemo(() => {
    const groups: Array<{
      readonly group: FormulaReferenceGroup
      readonly items: ReadonlyArray<{
        readonly option: FormulaReferenceOption
        readonly flatIndex: number
      }>
    }> = []

    let flatIndex = 0
    for (const group of GROUP_ORDER) {
      const matches = filteredReferences.filter((opt) => opt.group === group)
      if (matches.length > 0) {
        groups.push({
          group,
          items: matches.map((option) => {
            const entry = { option, flatIndex }
            flatIndex += 1
            return entry
          }),
        })
      }
    }
    return groups
  }, [filteredReferences])

  const flatOrderedOptions = useMemo(
    () =>
      groupedReferences.flatMap((section) =>
        section.items.map((item) => item.option),
      ),
    [groupedReferences],
  )

  useEffect(() => {
    if (highlightedIndex >= flatOrderedOptions.length) {
      setHighlightedIndex(0)
    }
  }, [flatOrderedOptions.length, highlightedIndex])

  useEffect(() => {
    if (!dropdownOpen) {
      return
    }
    const handlePointerDown = (event: MouseEvent): void => {
      const target = event.target
      if (
        target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [dropdownOpen])

  const insertReference = (option: FormulaReferenceOption): void => {
    const input = inputRef.current
    const currentCursor = input?.selectionStart ?? cursor
    const mention = findActiveMention(value, currentCursor)

    let nextValue: string
    let nextCursor: number
    if (mention !== null) {
      const before = value.slice(0, mention.startIndex)
      const after = value.slice(mention.endIndex)
      const inserted = `@${option.token}`
      nextValue = `${before}${inserted}${after}`
      nextCursor = before.length + inserted.length
    } else {
      const before = value.slice(0, currentCursor)
      const after = value.slice(currentCursor)
      const needsLeadingSpace =
        before.length > 0 && !/[\s+\-*/(×÷]$/.test(before)
      const inserted = `${needsLeadingSpace ? ' ' : ''}@${option.token}`
      nextValue = `${before}${inserted}${after}`
      nextCursor = before.length + inserted.length
    }

    onChange(nextValue)
    setCursor(nextCursor)
    setDropdownOpen(false)
    setHighlightedIndex(0)

    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus()
        inputRef.current.setSelectionRange(nextCursor, nextCursor)
      }
    })
  }

  const handleOpenPicker = (): void => {
    const input = inputRef.current
    if (input) {
      input.focus()
      setCursor(input.selectionStart ?? value.length)
    }
    setDropdownOpen((prev) => !prev)
    setHighlightedIndex(0)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (dropdownOpen && flatOrderedOptions.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setHighlightedIndex((prev) => (prev + 1) % flatOrderedOptions.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setHighlightedIndex(
          (prev) =>
            (prev - 1 + flatOrderedOptions.length) % flatOrderedOptions.length,
        )
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        const selected = flatOrderedOptions[highlightedIndex]
        if (selected !== undefined) {
          event.preventDefault()
          insertReference(selected)
          return
        }
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setDropdownOpen(false)
        return
      }
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      setDropdownOpen(false)
      onCommit(value)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setDropdownOpen(false)
      onCancel?.()
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={`flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm transition-colors focus-within:border-teal-600 dark:border-slate-700/80 dark:bg-slate-950/70 dark:focus-within:border-teal-500 ${containerClassName}`}
      >
        {prefix !== undefined ? prefix : null}
        <input
          ref={inputRef}
          type="text"
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={dropdownOpen && flatOrderedOptions.length > 0}
          value={value}
          onChange={(event) => {
            const nextValue = event.target.value
            const nextCursor = event.target.selectionStart ?? nextValue.length
            onChange(nextValue)
            setCursor(nextCursor)
            const mention = findActiveMention(nextValue, nextCursor)
            setDropdownOpen(mention !== null)
            setHighlightedIndex(0)
          }}
          onClick={(event) => {
            const nextCursor = event.currentTarget.selectionStart ?? value.length
            setCursor(nextCursor)
            const mention = findActiveMention(value, nextCursor)
            if (mention !== null) {
              setDropdownOpen(true)
            }
          }}
          onKeyUp={(event) => {
            if (
              event.key === 'ArrowLeft' ||
              event.key === 'ArrowRight' ||
              event.key === 'Home' ||
              event.key === 'End'
            ) {
              const nextCursor =
                event.currentTarget.selectionStart ?? value.length
              setCursor(nextCursor)
              const mention = findActiveMention(value, nextCursor)
              setDropdownOpen(mention !== null)
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            setDropdownOpen(false)
            if (commitOnBlur) {
              onCommit(value)
            }
          }}
          className={`min-w-0 flex-1 bg-transparent text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500 ${inputClassName}`}
        />
        {showAtButton && references.length > 0 ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(event) => {
              event.preventDefault()
              handleOpenPicker()
            }}
            aria-label="Inserir referência @"
            title="Inserir referência (@)"
            className="ml-1 shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-teal-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-teal-400"
          >
            <AtSign className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {dropdownOpen && flatOrderedOptions.length > 0 ? (
        <div
          role="listbox"
          aria-label="Referências disponíveis"
          className="absolute right-0 left-0 z-30 mt-1 max-h-60 min-w-[240px] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/60"
        >
          {groupedReferences.map((section) => (
            <div key={section.group} className="py-0.5">
              <div className="px-3 py-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                {section.group}
              </div>
              {section.items.map(({ option, flatIndex }) => {
                const isHighlighted = flatIndex === highlightedIndex
                return (
                  <button
                    key={option.key}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      insertReference(option)
                    }}
                    onMouseEnter={() => setHighlightedIndex(flatIndex)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                      isHighlighted
                        ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono font-semibold text-teal-800 dark:text-teal-400">
                        @{option.token}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {option.label}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      {formatBRL(option.currentCents)}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
