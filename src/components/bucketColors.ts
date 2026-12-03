import type { BucketColor } from '../domain/types'

export interface BucketColorTokens {
  readonly label: string
  readonly hex: string
  readonly darkHex: string
  readonly dotClass: string
  readonly barClass: string
  readonly softBgClass: string
}

export const BUCKET_COLOR_MAP: Record<BucketColor, BucketColorTokens> = {
  slate: {
    label: 'Ardósia',
    hex: '#334155',
    darkHex: '#94A3B8',
    dotClass: 'bg-slate-700 dark:bg-slate-400',
    barClass: 'bg-slate-700 dark:bg-slate-400',
    softBgClass: 'bg-slate-100 dark:bg-slate-800',
  },
  stone: {
    label: 'Pedra',
    hex: '#57534E',
    darkHex: '#A8A29E',
    dotClass: 'bg-stone-600 dark:bg-stone-400',
    barClass: 'bg-stone-600 dark:bg-stone-400',
    softBgClass: 'bg-stone-100 dark:bg-stone-800',
  },
  red: {
    label: 'Vermelho',
    hex: '#DC2626',
    darkHex: '#F87171',
    dotClass: 'bg-red-600 dark:bg-red-500',
    barClass: 'bg-red-500',
    softBgClass: 'bg-red-50 dark:bg-red-950/50',
  },
  orange: {
    label: 'Laranja',
    hex: '#EA580C',
    darkHex: '#FB923C',
    dotClass: 'bg-orange-600 dark:bg-orange-500',
    barClass: 'bg-orange-500',
    softBgClass: 'bg-orange-50 dark:bg-orange-950/50',
  },
  amber: {
    label: 'Âmbar',
    hex: '#D97706',
    darkHex: '#FBBF24',
    dotClass: 'bg-amber-600 dark:bg-amber-500',
    barClass: 'bg-amber-500',
    softBgClass: 'bg-amber-50 dark:bg-amber-950/50',
  },
  lime: {
    label: 'Lima',
    hex: '#65A30D',
    darkHex: '#A3E635',
    dotClass: 'bg-lime-600 dark:bg-lime-500',
    barClass: 'bg-lime-500',
    softBgClass: 'bg-lime-50 dark:bg-lime-950/50',
  },
  emerald: {
    label: 'Esmeralda',
    hex: '#059669',
    darkHex: '#34D399',
    dotClass: 'bg-emerald-600 dark:bg-emerald-500',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
    softBgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  teal: {
    label: 'Verde-azulado',
    hex: '#0F766E',
    darkHex: '#2DD4BF',
    dotClass: 'bg-teal-700 dark:bg-teal-400',
    barClass: 'bg-teal-600 dark:bg-teal-500',
    softBgClass: 'bg-teal-50 dark:bg-teal-950/50',
  },
  cyan: {
    label: 'Ciano',
    hex: '#0891B2',
    darkHex: '#22D3EE',
    dotClass: 'bg-cyan-600 dark:bg-cyan-400',
    barClass: 'bg-cyan-500',
    softBgClass: 'bg-cyan-50 dark:bg-cyan-950/50',
  },
  sky: {
    label: 'Azul-céu',
    hex: '#0284C7',
    darkHex: '#38BDF8',
    dotClass: 'bg-sky-600 dark:bg-sky-400',
    barClass: 'bg-sky-500',
    softBgClass: 'bg-sky-50 dark:bg-sky-950/50',
  },
  blue: {
    label: 'Azul',
    hex: '#2563EB',
    darkHex: '#60A5FA',
    dotClass: 'bg-blue-600 dark:bg-blue-500',
    barClass: 'bg-blue-600 dark:bg-blue-500',
    softBgClass: 'bg-blue-50 dark:bg-blue-950/50',
  },
  indigo: {
    label: 'Índigo',
    hex: '#4F46E5',
    darkHex: '#818CF8',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    barClass: 'bg-indigo-500',
    softBgClass: 'bg-indigo-50 dark:bg-indigo-950/50',
  },
  violet: {
    label: 'Violeta',
    hex: '#7C3AED',
    darkHex: '#A78BFA',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    barClass: 'bg-violet-500',
    softBgClass: 'bg-violet-50 dark:bg-violet-950/50',
  },
  purple: {
    label: 'Roxo',
    hex: '#9333EA',
    darkHex: '#C084FC',
    dotClass: 'bg-purple-600 dark:bg-purple-400',
    barClass: 'bg-purple-500',
    softBgClass: 'bg-purple-50 dark:bg-purple-950/50',
  },
  fuchsia: {
    label: 'Fúcsia',
    hex: '#C026D3',
    darkHex: '#E879F9',
    dotClass: 'bg-fuchsia-600 dark:bg-fuchsia-400',
    barClass: 'bg-fuchsia-500',
    softBgClass: 'bg-fuchsia-50 dark:bg-fuchsia-950/50',
  },
  rose: {
    label: 'Rosa',
    hex: '#E11D48',
    darkHex: '#FB7185',
    dotClass: 'bg-rose-600 dark:bg-rose-500',
    barClass: 'bg-rose-500',
    softBgClass: 'bg-rose-50 dark:bg-rose-950/50',
  },
}
