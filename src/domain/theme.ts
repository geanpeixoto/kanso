export const THEME_PREFERENCES = ['light', 'system', 'dark'] as const

export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'kanso-theme:v1'

export function parseThemePreference(value: unknown): ThemePreference | null {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value
  }
  return null
}

export function resolveTheme(options: {
  readonly preference: ThemePreference
  readonly systemPrefersDark: boolean
}): ResolvedTheme {
  switch (options.preference) {
    case 'light':
      return 'light'
    case 'dark':
      return 'dark'
    case 'system':
      return options.systemPrefersDark ? 'dark' : 'light'
    default: {
      const _exhaustive: never = options.preference
      return _exhaustive
    }
  }
}

export function loadThemePreference(): ThemePreference {
  if (typeof window === 'undefined') {
    return 'system'
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    return parseThemePreference(raw) ?? 'system'
  } catch {
    return 'system'
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`
