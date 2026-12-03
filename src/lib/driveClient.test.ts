import { describe, expect, it } from 'vitest'
import { createBackup, serializeBackup } from '../domain/backup'
import { createDefaultPlan } from '../domain/defaults'
import { DriveError, createDriveClient } from './driveClient'

interface Call {
  url: string
  init?: RequestInit
}

function fakeFetch(responses: Response[]) {
  const calls: Call[] = []
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    const next = responses.shift()
    if (!next) throw new Error('unexpected request')
    return next
  }
  return { fn, calls }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })

const backup = createBackup(createDefaultPlan(), 60, new Date('2026-01-01T00:00:00Z'))

describe('drive client', () => {
  it('returns null when no backup file exists', async () => {
    const { fn, calls } = fakeFetch([json({ files: [] })])
    const client = createDriveClient('tok', fn)
    expect(await client.readBackup()).toBeNull()
    expect(calls[0]?.url).toContain('spaces=appDataFolder')
    expect((calls[0]?.init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer tok',
    )
  })

  it('reads and validates an existing backup', async () => {
    const { fn } = fakeFetch([
      json({ files: [{ id: 'f1' }] }),
      new Response(serializeBackup(backup)),
    ])
    expect(await createDriveClient('t', fn).readBackup()).toEqual(backup)
  })

  it('throws on an invalid stored backup', async () => {
    const { fn } = fakeFetch([
      json({ files: [{ id: 'f1' }] }),
      new Response('garbage'),
    ])
    await expect(createDriveClient('t', fn).readBackup()).rejects.toMatchObject({
      status: 422,
    })
  })

  it('creates the file in appDataFolder on first save', async () => {
    const { fn, calls } = fakeFetch([json({ files: [] }), json({ id: 'new' })])
    await createDriveClient('t', fn).writeBackup(backup)
    expect(calls[1]?.init?.method).toBe('POST')
    expect(calls[1]?.url).toContain('uploadType=multipart')
    expect(String(calls[1]?.init?.body)).toContain('"parents":["appDataFolder"]')
  })

  it('updates in place when the file exists', async () => {
    const { fn, calls } = fakeFetch([json({ files: [{ id: 'f1' }] }), json({})])
    await createDriveClient('t', fn).writeBackup(backup)
    expect(calls[1]?.init?.method).toBe('PATCH')
    expect(calls[1]?.url).toContain('/files/f1?uploadType=media')
  })

  it('surfaces HTTP errors with status', async () => {
    const { fn } = fakeFetch([json({}, 401)])
    const error = await createDriveClient('t', fn).getUser().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DriveError)
    expect((error as DriveError).status).toBe(401)
  })
})
