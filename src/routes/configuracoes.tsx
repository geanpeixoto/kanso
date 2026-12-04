import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '../components/SettingsPage'

export const Route = createFileRoute('/configuracoes')({
  component: SettingsRoute,
})

function SettingsRoute() {
  return <SettingsPage />
}
