import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { AppHeader } from '../components/AppHeader'
import { BackupProvider } from '../components/BackupContext'
import { PlanProvider } from '../components/PlanContext'
import { ThemeProvider } from '../components/ThemeContext'
import { THEME_INIT_SCRIPT } from '../domain/theme'
import appCss from '../styles/app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Kanso — Calculadora de Caixinhas' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
      },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <ThemeProvider>
        <PlanProvider>
          <BackupProvider>
            <AppHeader />
            <Outlet />
          </BackupProvider>
        </PlanProvider>
      </ThemeProvider>
    </RootDocument>
  )
}

function RootDocument({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#F6F8FA] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
