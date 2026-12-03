import { createFileRoute } from '@tanstack/react-router'
import { SavingsProjectionsPage } from '../components/SavingsProjectionsPage'

export const Route = createFileRoute('/projecoes')({
  component: ProjectionsRoute,
})

function ProjectionsRoute() {
  return <SavingsProjectionsPage />
}
