import { Link } from '@tanstack/react-router'
import { Banknote, PiggyBank, Settings, Wallet } from 'lucide-react'

export function AppHeader() {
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
            to="/rendas"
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
            <Banknote className="h-3.5 w-3.5" />
            <span>Rendas</span>
          </Link>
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

        <Link
          to="/configuracoes"
          aria-label="Configurações"
          activeProps={{
            className:
              'border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-300',
          }}
          inactiveProps={{
            className:
              'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
          }}
          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Configurações</span>
        </Link>
      </div>
    </header>
  )
}
