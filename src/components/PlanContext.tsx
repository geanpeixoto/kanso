import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { createDefaultPlan } from '../domain/defaults'
import { DEFAULT_PROJECTION_HORIZON_MONTHS } from '../domain/projections'
import { loadPlanFromStorage, savePlanToStorage } from '../domain/storage'
import type { AllocationPlan, AllocationResult } from '../domain/types'

interface PlanContextValue {
  readonly plan: AllocationPlan
  readonly errorMessage: string | null
  readonly horizonMonths: number
  readonly applyResult: (result: AllocationResult) => void
  readonly clearError: () => void
  readonly setHorizonMonths: (months: number) => void
}

const PlanContext = createContext<PlanContextValue | null>(null)

export function PlanProvider({ children }: { readonly children: ReactNode }) {
  const [plan, setPlan] = useState<AllocationPlan>(() => createDefaultPlan())
  const [hydrated, setHydrated] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [horizonMonths, setHorizonMonths] = useState<number>(
    DEFAULT_PROJECTION_HORIZON_MONTHS,
  )

  useEffect(() => {
    setPlan(loadPlanFromStorage())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) {
      return
    }
    savePlanToStorage(plan)
  }, [plan, hydrated])

  const applyResult = (result: AllocationResult): void => {
    if (result.ok) {
      setPlan(result.plan)
      setErrorMessage(null)
    } else {
      setErrorMessage(result.message)
    }
  }

  const clearError = (): void => {
    setErrorMessage(null)
  }

  return (
    <PlanContext.Provider
      value={{
        plan,
        errorMessage,
        horizonMonths,
        applyResult,
        clearError,
        setHorizonMonths,
      }}
    >
      {children}
    </PlanContext.Provider>
  )
}

export function usePlan(): PlanContextValue {
  const value = useContext(PlanContext)
  if (value === null) {
    throw new Error('usePlan must be used within a PlanProvider')
  }
  return value
}
