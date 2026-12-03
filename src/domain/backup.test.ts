import { describe, expect, it } from 'vitest'
import {
  backupFileName,
  createBackup,
  isRemoteNewer,
  parseBackup,
  serializeBackup,
} from './backup'
import { createDefaultPlan } from './defaults'

describe('backup envelope', () => {
  const now = new Date('2026-03-04T10:00:00.000Z')

  it('round-trips plan and horizon', () => {
    const plan = createDefaultPlan()
    const backup = createBackup(plan, 120, now)
    const parsed = parseBackup(serializeBackup(backup))
    expect(parsed).toEqual(backup)
    expect(parsed?.updatedAt).toBe('2026-03-04T10:00:00.000Z')
  })

  it('rejects invalid JSON, wrong version and bad horizon', () => {
    const backup = createBackup(createDefaultPlan(), 60, now)
    expect(parseBackup('not json')).toBeNull()
    expect(parseBackup(JSON.stringify({ ...backup, version: 2 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...backup, horizonMonths: 0 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...backup, horizonMonths: 601 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...backup, updatedAt: 'x' }))).toBeNull()
  })

  it('rejects an unbalanced plan', () => {
    const plan = createDefaultPlan()
    const [first, ...rest] = plan.buckets
    if (!first) throw new Error('default plan has no buckets')
    const broken = {
      ...plan,
      buckets: [{ ...first, amountCents: first.amountCents + 1 }, ...rest],
    }
    const backup = createBackup(broken, 60, now)
    expect(parseBackup(serializeBackup(backup))).toBeNull()
  })

  it('names files by date', () => {
    expect(backupFileName(now)).toBe('kanso-backup-2026-03-04.json')
  })

  it('detects a newer remote backup', () => {
    expect(isRemoteNewer('2026-01-02T00:00:00Z', null)).toBe(true)
    expect(isRemoteNewer('2026-01-02T00:00:00Z', '2026-01-01T00:00:00Z')).toBe(true)
    expect(isRemoteNewer('2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')).toBe(false)
  })
})
