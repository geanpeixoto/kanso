import type { BucketColor } from '../domain/types'

export interface BucketColorTokens {
  readonly label: string
  readonly hex: string
  readonly dotClass: string
  readonly barClass: string
  readonly softBgClass: string
}

export const BUCKET_COLOR_MAP: Record<BucketColor, BucketColorTokens> = {
  slate: {
    label: 'Ardósia',
    hex: '#334155',
    dotClass: 'bg-slate-700',
    barClass: 'bg-slate-700',
    softBgClass: 'bg-slate-100',
  },
  stone: {
    label: 'Pedra',
    hex: '#57534E',
    dotClass: 'bg-stone-600',
    barClass: 'bg-stone-600',
    softBgClass: 'bg-stone-100',
  },
  red: {
    label: 'Vermelho',
    hex: '#DC2626',
    dotClass: 'bg-red-600',
    barClass: 'bg-red-500',
    softBgClass: 'bg-red-50',
  },
  orange: {
    label: 'Laranja',
    hex: '#EA580C',
    dotClass: 'bg-orange-600',
    barClass: 'bg-orange-500',
    softBgClass: 'bg-orange-50',
  },
  amber: {
    label: 'Âmbar',
    hex: '#D97706',
    dotClass: 'bg-amber-600',
    barClass: 'bg-amber-500',
    softBgClass: 'bg-amber-50',
  },
  lime: {
    label: 'Lima',
    hex: '#65A30D',
    dotClass: 'bg-lime-600',
    barClass: 'bg-lime-500',
    softBgClass: 'bg-lime-50',
  },
  emerald: {
    label: 'Esmeralda',
    hex: '#059669',
    dotClass: 'bg-emerald-600',
    barClass: 'bg-emerald-600',
    softBgClass: 'bg-emerald-50',
  },
  teal: {
    label: 'Verde-azulado',
    hex: '#0F766E',
    dotClass: 'bg-teal-700',
    barClass: 'bg-teal-600',
    softBgClass: 'bg-teal-50',
  },
  cyan: {
    label: 'Ciano',
    hex: '#0891B2',
    dotClass: 'bg-cyan-600',
    barClass: 'bg-cyan-500',
    softBgClass: 'bg-cyan-50',
  },
  sky: {
    label: 'Azul-céu',
    hex: '#0284C7',
    dotClass: 'bg-sky-600',
    barClass: 'bg-sky-500',
    softBgClass: 'bg-sky-50',
  },
  blue: {
    label: 'Azul',
    hex: '#2563EB',
    dotClass: 'bg-blue-600',
    barClass: 'bg-blue-600',
    softBgClass: 'bg-blue-50',
  },
  indigo: {
    label: 'Índigo',
    hex: '#4F46E5',
    dotClass: 'bg-indigo-600',
    barClass: 'bg-indigo-500',
    softBgClass: 'bg-indigo-50',
  },
  violet: {
    label: 'Violeta',
    hex: '#7C3AED',
    dotClass: 'bg-violet-600',
    barClass: 'bg-violet-500',
    softBgClass: 'bg-violet-50',
  },
  purple: {
    label: 'Roxo',
    hex: '#9333EA',
    dotClass: 'bg-purple-600',
    barClass: 'bg-purple-500',
    softBgClass: 'bg-purple-50',
  },
  fuchsia: {
    label: 'Fúcsia',
    hex: '#C026D3',
    dotClass: 'bg-fuchsia-600',
    barClass: 'bg-fuchsia-500',
    softBgClass: 'bg-fuchsia-50',
  },
  rose: {
    label: 'Rosa',
    hex: '#E11D48',
    dotClass: 'bg-rose-600',
    barClass: 'bg-rose-500',
    softBgClass: 'bg-rose-50',
  },
}
