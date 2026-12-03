import { createDefaultSavingsProjection } from './projections'
import type { AllocationPlan } from './types'

export function createDefaultPlan(): AllocationPlan {
  return {
    incomeSources: [
      {
        id: 'income-primary',
        name: 'Renda principal',
        amountCents: 1_000_000,
        active: true,
      },
      {
        id: 'income-extra',
        name: 'Renda extra',
        amountCents: 200_000,
        active: false,
      },
    ],
    buckets: [
      {
        id: 'bucket-fixed',
        name: 'Contas fixas',
        kind: 'expense',
        amountCents: 300_000,
        lock: { kind: 'amount' },
        color: 'slate',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-daily',
        name: 'Dia a dia',
        kind: 'expense',
        amountCents: 250_000,
        lock: { kind: 'none' },
        color: 'teal',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-goals',
        name: 'Investimentos',
        kind: 'savings',
        amountCents: 100_000,
        lock: { kind: 'amount' },
        color: 'amber',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-emergency',
        name: 'Reserva de emergência',
        kind: 'savings',
        amountCents: 150_000,
        lock: { kind: 'none' },
        color: 'emerald',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-travel',
        name: 'Viagens',
        kind: 'savings',
        amountCents: 100_000,
        lock: { kind: 'none' },
        color: 'sky',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-leisure',
        name: 'Lazer',
        kind: 'expense',
        amountCents: 50_000,
        lock: { kind: 'none' },
        color: 'rose',
        projection: createDefaultSavingsProjection(),
      },
      {
        id: 'bucket-personal',
        name: 'Gastos livres',
        kind: 'expense',
        amountCents: 50_000,
        lock: { kind: 'none' },
        color: 'indigo',
        projection: createDefaultSavingsProjection(),
      },
    ],
  }
}
