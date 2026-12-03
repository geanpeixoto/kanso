import { Link } from '@tanstack/react-router'
import { Monitor, Moon, PiggyBank, Sun, Wallet } from 'lucide-react'
import type { ThemePreference } from '../domain/theme'
import { BackupMenu } from './BackupMenu'
import { useTheme } from './ThemeContext'

const THEME_OPTIONS: ReadonlyArray<{
  readonly value: ThemePreference
  readonly label: string
  readonly icon: typeof Sun
}> = [
  { value: 'light', label: 'Tema claro', icon: Sun },
  { value: 'system', label: 'Tema do sistema', icon: Monitor },
  { value: 'dark', label: 'Tema escuro', icon: Moon },
]

export function AppHeader() {
  const { preference, setPreference } = useTheme()

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-slate-900 transition-colors hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
        >
          Kanso
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80"
        >
          <Link
            to="/"
            activeOptions={{ exact: true }}
            activeProps={{
              className:
                'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100',
            }}
            inactiveProps={{
              className:
                'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Orçamento</span>
          </Link>
          <Link
            to="/projecoes"
            activeProps={{
              className:
                'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100',
            }}
            inactiveProps={{
              className:
                'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm"
          >
            <PiggyBank className="h-3.5 w-3.5" />
            <span>Projeções</span>
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Aparência"
            className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80"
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
                  aria-label={option.label}
                  title={option.label}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              )
            })}
          </div>

          <BackupMenu />
        </div>
      </div>
    </header>
  )
}
