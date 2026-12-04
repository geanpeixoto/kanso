import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import {
  backupFileName,
  createBackup,
  isRemoteNewer,
  parseBackup,
  serializeBackup,
} from '../domain/backup'
import { DriveError, createDriveClient } from '../lib/driveClient'
import type { DriveUser } from '../lib/driveClient'
import {
  isDriveConfigured,
  requestDriveAccessToken,
  revokeDriveAccessToken,
} from '../lib/googleAuth'
import { usePlan } from './PlanContext'

const LAST_SYNC_KEY = 'kanso-drive-last-sync:v1'

function readLastSync(): string | null {
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY)
  } catch {
    return null
  }
}

function writeLastSync(value: string): void {
  try {
    window.localStorage.setItem(LAST_SYNC_KEY, value)
  } catch {
    // Ignore storage errors
  }
}

export function formatBackupTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function describeError(error: unknown): string {
  if (error instanceof DriveError) {
    return error.status === 401
      ? 'Sessão do Google expirada. Conecte novamente.'
      : error.message
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return 'Algo deu errado.'
}

export interface DriveSession {
  readonly token: string
  readonly user: DriveUser
}

interface BackupContextValue {
  readonly isDriveConfigured: boolean
  readonly session: DriveSession | null
  readonly remoteAt: string | null
  readonly busy: boolean
  readonly message: string | null
  readonly connect: () => Promise<void>
  readonly disconnect: () => void
  readonly saveToDrive: () => Promise<void>
  readonly restoreFromDrive: () => Promise<void>
  readonly exportJson: () => void
  readonly importJson: (file: File | undefined) => Promise<void>
}

const BackupContext = createContext<BackupContextValue | null>(null)

export function BackupProvider({
  children,
}: {
  readonly children: ReactNode
}) {
  const { plan, horizonMonths, replaceState } = usePlan()
  const [session, setSession] = useState<DriveSession | null>(null)
  const [remoteAt, setRemoteAt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch (error: unknown) {
      if (error instanceof DriveError && error.status === 401) {
        setSession(null)
      }
      setMessage(describeError(error))
    } finally {
      setBusy(false)
    }
  }

  const connect = (): Promise<void> =>
    run(async () => {
      const token = await requestDriveAccessToken()
      const client = createDriveClient(token)
      const user = await client.getUser()
      const remote = await client.readBackup()
      setSession({ token, user })
      setRemoteAt(remote?.updatedAt ?? null)
    })

  const disconnect = (): void => {
    if (session) {
      revokeDriveAccessToken(session.token)
    }
    setSession(null)
    setRemoteAt(null)
    setMessage(null)
  }

  const saveToDrive = (): Promise<void> =>
    run(async () => {
      if (!session) return
      const client = createDriveClient(session.token)
      const remote = await client.readBackup()
      if (
        remote &&
        isRemoteNewer(remote.updatedAt, readLastSync()) &&
        !window.confirm(
          `O backup no Drive (${formatBackupTimestamp(remote.updatedAt)}) tem alterações que este dispositivo não tem. Sobrescrever?`,
        )
      ) {
        setRemoteAt(remote.updatedAt)
        return
      }
      const backup = createBackup(plan, horizonMonths)
      await client.writeBackup(backup)
      writeLastSync(backup.updatedAt)
      setRemoteAt(backup.updatedAt)
      setMessage('Backup salvo no Drive.')
    })

  const restoreFromDrive = (): Promise<void> =>
    run(async () => {
      if (!session) return
      const remote = await createDriveClient(session.token).readBackup()
      if (!remote) {
        setRemoteAt(null)
        setMessage('Nenhum backup no Drive.')
        return
      }
      setRemoteAt(remote.updatedAt)
      if (
        !window.confirm(
          `Substituir os dados deste dispositivo pelo backup de ${formatBackupTimestamp(remote.updatedAt)}?`,
        )
      ) {
        return
      }
      replaceState(remote.plan, remote.horizonMonths)
      writeLastSync(remote.updatedAt)
      setMessage('Backup restaurado.')
    })

  const exportJson = (): void => {
    const blob = new Blob([serializeBackup(createBackup(plan, horizonMonths))], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = backupFileName()
    link.click()
    URL.revokeObjectURL(url)
  }

  const importJson = async (file: File | undefined): Promise<void> => {
    if (!file) return
    const backup = parseBackup(await file.text())
    if (!backup) {
      setMessage('Arquivo de backup inválido.')
      return
    }
    if (
      window.confirm(
        `Substituir os dados deste dispositivo pelo backup de ${formatBackupTimestamp(backup.updatedAt)}?`,
      )
    ) {
      replaceState(backup.plan, backup.horizonMonths)
      setMessage('Backup importado.')
    }
  }

  return (
    <BackupContext.Provider
      value={{
        isDriveConfigured,
        session,
        remoteAt,
        busy,
        message,
        connect,
        disconnect,
        saveToDrive,
        restoreFromDrive,
        exportJson,
        importJson,
      }}
    >
      {children}
    </BackupContext.Provider>
  )
}

export function useBackup(): BackupContextValue {
  const value = useContext(BackupContext)
  if (value === null) {
    throw new Error('useBackup must be used within a BackupProvider')
  }
  return value
}
