import { isValidHorizonMonths, parsePlanValue } from './storage'
import type { AllocationPlan } from './types'

export const BACKUP_VERSION = 1

export interface Backup {
  readonly version: typeof BACKUP_VERSION
  readonly updatedAt: string
  readonly plan: AllocationPlan
  readonly horizonMonths: number
}

export function createBackup(
  plan: AllocationPlan,
  horizonMonths: number,
  now: Date = new Date(),
): Backup {
  return {
    version: BACKUP_VERSION,
    updatedAt: now.toISOString(),
    plan,
    horizonMonths,
  }
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 2)
}

export function parseBackup(raw: string): Backup | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null
  }
  const record = parsed as Record<string, unknown>
  const { version, updatedAt, plan: rawPlan, horizonMonths } = record
  if (
    version !== BACKUP_VERSION ||
    typeof updatedAt !== 'string' ||
    Number.isNaN(Date.parse(updatedAt)) ||
    !isValidHorizonMonths(horizonMonths)
  ) {
    return null
  }
  const plan = parsePlanValue(rawPlan)
  if (plan === null) {
    return null
  }
  return { version, updatedAt, plan, horizonMonths }
}

export function backupFileName(now: Date = new Date()): string {
  return `kanso-backup-${now.toISOString().slice(0, 10)}.json`
}

/** True when a Drive backup holds changes this device has not synced yet. */
export function isRemoteNewer(
  remoteUpdatedAt: string,
  lastSyncedAt: string | null,
): boolean {
  if (lastSyncedAt === null) {
    return true
  }
  return Date.parse(remoteUpdatedAt) > Date.parse(lastSyncedAt)
}
