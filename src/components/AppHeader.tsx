import { Link } from '@tanstack/react-router'
import { PiggyBank, Wallet } from 'lucide-react'
import { BackupMenu } from './BackupMenu'

export function AppHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-slate-900 transition-colors hover:text-teal-700"
        >
          Kanso
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
        >
          <Link
            to="/"
            activeOptions={{ exact: true }}
            activeProps={{
              className: 'bg-white text-slate-900 shadow-xs',
            }}
            inactiveProps={{
              className: 'text-slate-600 hover:text-slate-900',
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Orçamento</span>
          </Link>
          <Link
            to="/projecoes"
            activeProps={{
              className: 'bg-white text-slate-900 shadow-xs',
            }}
            inactiveProps={{
              className: 'text-slate-600 hover:text-slate-900',
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm"
          >
            <PiggyBank className="h-3.5 w-3.5" />
            <span>Projeções</span>
          </Link>
        </nav>

        <BackupMenu />
      </div>
    </header>
  )
}
