import { Cloud, Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  backupFileName,
  createBackup,
  isRemoteNewer,
  parseBackup,
  serializeBackup,
} from '../domain/backup'
import { DriveError, createDriveClient, type DriveUser } from '../lib/driveClient'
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

function formatTimestamp(iso: string): string {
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

interface DriveSession {
  readonly token: string
  readonly user: DriveUser
}

export function BackupMenu() {
  const { plan, horizonMonths, replaceState } = usePlan()
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState<DriveSession | null>(null)
  const [remoteAt, setRemoteAt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch (error) {
      if (error instanceof DriveError && error.status === 401) {
        setSession(null)
      }
      setMessage(describeError(error))
    } finally {
      setBusy(false)
    }
  }

  const connect = () =>
    run(async () => {
      const token = await requestDriveAccessToken()
      const client = createDriveClient(token)
      const user = await client.getUser()
      const remote = await client.readBackup()
      setSession({ token, user })
      setRemoteAt(remote?.updatedAt ?? null)
    })

  const disconnect = () => {
    if (session) {
      revokeDriveAccessToken(session.token)
    }
    setSession(null)
    setRemoteAt(null)
    setMessage(null)
  }

  const saveToDrive = () =>
    run(async () => {
      if (!session) return
      const client = createDriveClient(session.token)
      const remote = await client.readBackup()
      if (
        remote &&
        isRemoteNewer(remote.updatedAt, readLastSync()) &&
        !window.confirm(
          `O backup no Drive (${formatTimestamp(remote.updatedAt)}) tem alterações que este dispositivo não tem. Sobrescrever?`,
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

  const restoreFromDrive = () =>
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
          `Substituir os dados deste dispositivo pelo backup de ${formatTimestamp(remote.updatedAt)}?`,
        )
      ) {
        return
      }
      replaceState(remote.plan, remote.horizonMonths)
      writeLastSync(remote.updatedAt)
      setMessage('Backup restaurado.')
    })

  const exportJson = () => {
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

  const importJson = async (file: File | undefined) => {
    if (!file) return
    const backup = parseBackup(await file.text())
    if (!backup) {
      setMessage('Arquivo de backup inválido.')
      return
    }
    if (
      window.confirm(
        `Substituir os dados deste dispositivo pelo backup de ${formatTimestamp(backup.updatedAt)}?`,
      )
    ) {
      replaceState(backup.plan, backup.horizonMonths)
      setMessage('Backup importado.')
    }
  }

  const buttonClass =
    'inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800'

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Cloud className="h-3.5 w-3.5" />
        <span>Backup</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Backup"
          className="absolute right-0 z-20 mt-2 w-72 space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/60"
        >
          {isDriveConfigured && (
            <section className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Google Drive
              </h2>
              {session ? (
                <>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {session.user.email}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {remoteAt
                      ? `Último backup: ${formatTimestamp(remoteAt)}`
                      : 'Nenhum backup no Drive'}
                  </p>
                  <button type="button" disabled={busy} onClick={saveToDrive} className={buttonClass}>
                    Salvar no Drive
                  </button>
                  <button type="button" disabled={busy} onClick={restoreFromDrive} className={buttonClass}>
                    Restaurar do Drive
                  </button>
                  <button type="button" disabled={busy} onClick={disconnect} className={buttonClass}>
                    Desconectar
                  </button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={connect} className={buttonClass}>
                  Conectar Google Drive
                </button>
              )}
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Arquivo local
            </h2>
            <button type="button" onClick={exportJson} className={buttonClass}>
              <Download className="h-3.5 w-3.5" />
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className={buttonClass}
            >
              <Upload className="h-3.5 w-3.5" />
              Importar JSON
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void importJson(file)
              }}
            />
          </section>

          {message && (
            <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
              {message}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
