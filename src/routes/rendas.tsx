import { createFileRoute } from '@tanstack/react-router'
import { IncomesPage } from '../components/IncomesPage'

export const Route = createFileRoute('/rendas')({
  component: IncomesRoute,
})

function IncomesRoute() {
  return <IncomesPage />
}
