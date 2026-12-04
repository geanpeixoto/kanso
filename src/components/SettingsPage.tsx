import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Cloud,
  Download,
  Monitor,
  Moon,
  Sun,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { parseIntegerInput } from '../domain/format'
import {
  MAX_PROJECTION_HORIZON_MONTHS,
  formatHorizonDuration,
} from '../domain/projections'
import type { ThemePreference } from '../domain/theme'
import { formatBackupTimestamp, useBackup } from './BackupContext'
import { usePlan } from './PlanContext'
import { useTheme } from './ThemeContext'

const THEME_OPTIONS: ReadonlyArray<{
  readonly value: ThemePreference
  readonly label: string
  readonly description: string
  readonly icon: typeof Sun
}> = [
  {
    value: 'light',
    label: 'Claro',
    description: 'Interface clara o tempo todo',
    icon: Sun,
  },
  {
    value: 'system',
    label: 'Sistema',
    description: 'Acompanha o tema do dispositivo',
    icon: Monitor,
  },
  {
    value: 'dark',
    label: 'Escuro',
    description: 'Interface escura o tempo todo',
    icon: Moon,
  },
]

const HORIZON_PRESETS = [
  { label: '1 ano', months: 12 },
  { label: '2 anos', months: 24 },
  { label: '5 anos', months: 60 },
  { label: '10 anos', months: 120 },
] as const

export function SettingsPage() {
  const { preference, setPreference } = useTheme()
  const { horizonMonths, setHorizonMonths } = usePlan()
  const {
    isDriveConfigured,
    session,
    remoteAt,
    busy,
    message,
    connect,
    disconnect,
    saveToDrive,
    restoreFromDrive,
    exportJson,
    importJson,
  } = useBackup()

  const [customMonthsDraft, setCustomMonthsDraft] = useState<string | null>(
    null,
  )
  const fileInput = useRef<HTMLInputElement>(null)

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

  const actionButtonClass =
    'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Personalize a aparência do aplicativo, o horizonte das projeções e o
          backup dos seus dados.
        </p>
      </header>

      <div className="mt-6 space-y-5">
        <section
          aria-label="Aparência"
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Aparência
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Escolha como o Kanso deve ser exibido neste dispositivo.
            </p>
          </div>

          <div
            role="group"
            aria-label="Tema"
            className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon
              const active = preference === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPreference(option.value)}
                  aria-pressed={active}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    active
                      ? 'border-teal-600 bg-teal-50/60 text-teal-900 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{option.label}</div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {option.description}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section
          aria-label="Horizonte das projeções"
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Horizonte das projeções
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Período usado para simular o acúmulo das caixinhas na aba de
                Projeções ({formatHorizonDuration(horizonMonths)}).
              </p>
            </div>

            <Link
              to="/projecoes"
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 transition-colors hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              <span>Ver projeções</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {HORIZON_PRESETS.map((preset) => {
              const active = horizonMonths === preset.months
              return (
                <button
                  key={preset.months}
                  type="button"
                  onClick={() => setHorizonMonths(preset.months)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-600 dark:bg-teal-600'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}

            <div className="flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus-within:border-teal-600 dark:border-slate-700 dark:bg-slate-950/70 dark:focus-within:border-teal-500">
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
                className="w-12 bg-transparent text-right font-medium text-slate-800 tabular-nums outline-none dark:text-slate-100"
              />
              <span className="ml-1 text-slate-400 dark:text-slate-500">
                meses
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Backup e dados"
          className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Backup e dados
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Salve uma cópia do seu plano e horizonte na nuvem ou em um arquivo
              JSON local.
            </p>
          </div>

          <div className="mt-4 space-y-5">
            {isDriveConfigured && (
              <div className="space-y-3 border-b border-slate-100 pb-5 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  <Cloud className="h-3.5 w-3.5" />
                  <span>Google Drive</span>
                </div>

                {session ? (
                  <div className="space-y-3">
                    <div className="space-y-0.5 text-xs">
                      <p className="font-medium text-slate-700 dark:text-slate-200">
                        {session.user.email}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {remoteAt
                          ? `Último backup: ${formatBackupTimestamp(remoteAt)}`
                          : 'Nenhum backup no Drive'}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveToDrive()}
                        className={actionButtonClass}
                      >
                        Salvar no Drive
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void restoreFromDrive()}
                        className={actionButtonClass}
                      >
                        Restaurar do Drive
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={disconnect}
                        className={actionButtonClass}
                      >
                        Desconectar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void connect()}
                    className={actionButtonClass}
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Conectar Google Drive
                  </button>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Arquivo local
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportJson}
                  className={actionButtonClass}
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className={actionButtonClass}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importar JSON
                </button>
              </div>

              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  void importJson(file)
                }}
              />
            </div>

            {message && (
              <p
                role="status"
                className="text-xs font-medium text-teal-700 dark:text-teal-400"
              >
                {message}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
