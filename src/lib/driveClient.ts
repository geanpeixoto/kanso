import { parseBackup, serializeBackup, type Backup } from '../domain/backup'

const BACKUP_FILE_NAME = 'kanso-backup.json'
const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3'

export class DriveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'DriveError'
  }
}

export interface DriveUser {
  readonly email: string
  readonly name: string
}

export interface DriveClient {
  readonly getUser: () => Promise<DriveUser>
  /** Returns null when no backup exists, throws when the stored file is invalid. */
  readonly readBackup: () => Promise<Backup | null>
  readonly writeBackup: (backup: Backup) => Promise<void>
}

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

export function createDriveClient(
  accessToken: string,
  fetchFn: FetchFn = (input, init) => fetch(input, init),
): DriveClient {
  async function call(url: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetchFn(url, {
      ...init,
      headers: {
        ...init.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    })
    if (!response.ok) {
      throw new DriveError(`Google Drive respondeu ${response.status}`, response.status)
    }
    return response
  }

  async function findFileId(): Promise<string | null> {
    const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}'`)
    const response = await call(
      `${API}/files?spaces=appDataFolder&q=${query}&fields=files(id)&pageSize=1`,
    )
    const body = (await response.json()) as { files?: { id: string }[] }
    return body.files?.[0]?.id ?? null
  }

  return {
    async getUser() {
      const response = await call(`${API}/about?fields=user(emailAddress,displayName)`)
      const body = (await response.json()) as {
        user?: { emailAddress?: string; displayName?: string }
      }
      return {
        email: body.user?.emailAddress ?? '',
        name: body.user?.displayName ?? '',
      }
    },

    async readBackup() {
      const id = await findFileId()
      if (id === null) {
        return null
      }
      const response = await call(`${API}/files/${id}?alt=media`)
      const backup = parseBackup(await response.text())
      if (backup === null) {
        throw new DriveError('O backup no Drive é inválido', 422)
      }
      return backup
    },

    async writeBackup(backup) {
      const body = serializeBackup(backup)
      const id = await findFileId()
      if (id !== null) {
        await call(`${UPLOAD_API}/files/${id}?uploadType=media`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body,
        })
        return
      }
      const boundary = `kanso-${Math.random().toString(36).slice(2)}`
      const metadata = JSON.stringify({
        name: BACKUP_FILE_NAME,
        parents: ['appDataFolder'],
      })
      const multipart =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n` +
        `--${boundary}--`
      await call(`${UPLOAD_API}/files?uploadType=multipart`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: multipart,
      })
    },
  }
}
