import { describe, expect, it } from 'vitest'
import { parseThemePreference, resolveTheme } from './theme'

describe('parseThemePreference', () => {
  it('accepts valid theme preferences', () => {
    expect(parseThemePreference('light')).toBe('light')
    expect(parseThemePreference('dark')).toBe('dark')
    expect(parseThemePreference('system')).toBe('system')
  })

  it('returns null for invalid or empty inputs', () => {
    expect(parseThemePreference(null)).toBeNull()
    expect(parseThemePreference(undefined)).toBeNull()
    expect(parseThemePreference('')).toBeNull()
    expect(parseThemePreference('auto')).toBeNull()
    expect(parseThemePreference(123)).toBeNull()
  })
})

describe('resolveTheme', () => {
  it('returns explicit light regardless of system preference', () => {
    expect(resolveTheme({ preference: 'light', systemPrefersDark: true })).toBe(
      'light',
    )
    expect(resolveTheme({ preference: 'light', systemPrefersDark: false })).toBe(
      'light',
    )
  })

  it('returns explicit dark regardless of system preference', () => {
    expect(resolveTheme({ preference: 'dark', systemPrefersDark: false })).toBe(
      'dark',
    )
    expect(resolveTheme({ preference: 'dark', systemPrefersDark: true })).toBe(
      'dark',
    )
  })

  it('follows system preference when set to system', () => {
    expect(resolveTheme({ preference: 'system', systemPrefersDark: true })).toBe(
      'dark',
    )
    expect(
      resolveTheme({ preference: 'system', systemPrefersDark: false }),
    ).toBe('light')
  })
})
