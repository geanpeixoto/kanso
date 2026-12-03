const GSI_SRC = 'https://accounts.google.com/gsi/client'
const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'

interface TokenResponse {
  access_token?: string
  error?: string
}

interface TokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void
}

interface GoogleGlobal {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string
        scope: string
        callback: (response: TokenResponse) => void
        error_callback: (error: { type: string }) => void
      }) => TokenClient
      revoke: (token: string, done?: () => void) => void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleGlobal
  }
}

export const GOOGLE_CLIENT_ID: string | undefined =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ||
  undefined

export const isDriveConfigured = GOOGLE_CLIENT_ID !== undefined

let gsiPromise: Promise<GoogleGlobal> | null = null

function loadGsi(): Promise<GoogleGlobal> {
  if (gsiPromise) {
    return gsiPromise
  }
  gsiPromise = new Promise<GoogleGlobal>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.onload = () => {
      if (window.google) {
        resolve(window.google)
      } else {
        reject(new Error('Google Identity Services indisponível'))
      }
    }
    script.onerror = () => reject(new Error('Falha ao carregar o Google'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    gsiPromise = null
    throw error
  })
  return gsiPromise
}

/** Opens the Google consent popup. Call only from a user click. */
export async function requestDriveAccessToken(): Promise<string> {
  if (GOOGLE_CLIENT_ID === undefined) {
    throw new Error('VITE_GOOGLE_CLIENT_ID não configurado')
  }
  const google = await loadGsi()
  return new Promise<string>((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_APPDATA_SCOPE,
      callback: (response) => {
        if (response.access_token) {
          resolve(response.access_token)
        } else {
          reject(new Error(response.error ?? 'Acesso negado'))
        }
      },
      error_callback: (error) => reject(new Error(error.type)),
    })
    client.requestAccessToken()
  })
}

export function revokeDriveAccessToken(token: string): void {
  window.google?.accounts.oauth2.revoke(token)
}
