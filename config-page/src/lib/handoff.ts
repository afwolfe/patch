// The phone opens this page with the current values in the query. Save returns the new values by
// navigating to `pebblejs://close#<encoded JSON>`, which the Pebble app turns into `webviewclosed`.
// Keys match src/pkjs/config.js.
import type { Settings } from './settings.ts'

export type AuthKind = 'none' | 'oauth' | 'pat'

export interface Launch {
  settings: Settings
  authKind: AuthKind
  /** Seconds the phone says the OAuth token has left. 0 when expired. */
  expiresIn: number
  returnTo: string
}

export const DEFAULT_RETURN_TO = 'pebblejs://close#'

/**
 * The emulator passes its own return_to (a local http URL). Anything else could send the
 * token to a third party, so only the Pebble scheme and loopback hosts pass.
 */
export function safeReturnTo(raw: string | null): string {
  if (!raw) return DEFAULT_RETURN_TO
  if (raw === DEFAULT_RETURN_TO) return raw
  try {
    const u = new URL(raw)
    const loopback = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]'
    if (u.protocol === 'http:' && loopback && !u.username && !u.password) return raw
  } catch {
    // fall through
  }
  return DEFAULT_RETURN_TO
}

export function parseLaunch(search: string): Launch {
  const q = new URLSearchParams(search)
  const kind = q.get('AuthKind')
  const left = Number(q.get('ExpiresIn'))
  return {
    settings: {
      showCC: q.get('SettingShowCC') === '1',
      // Absent means on, as in store.js.
      stripEmoji: q.get('SettingStripEmoji') !== '0',
    },
    authKind: kind === 'oauth' || kind === 'pat' ? kind : 'none',
    expiresIn: Number.isFinite(left) && left > 0 ? Math.floor(left) : 0,
    returnTo: safeReturnTo(q.get('return_to')),
  }
}

export interface TokenChange {
  /** Sign out. Wins over any token. */
  clear?: boolean
  token?: string
  kind?: 'oauth' | 'pat'
  /** Seconds left, for OAuth. */
  expiresIn?: number
}

export function buildPayload(s: Settings, t: TokenChange): Record<string, unknown> {
  const p: Record<string, unknown> = { SettingShowCC: s.showCC, SettingStripEmoji: s.stripEmoji }
  if (t.clear) {
    p.SettingClearToken = true
  } else if (t.token) {
    p.SettingToken = t.token
    p.SettingTokenKind = t.kind ?? 'pat'
    if (t.kind === 'oauth') p.SettingExpiresIn = t.expiresIn
  }
  return p
}

export function closeUrl(returnTo: string, payload: Record<string, unknown>): string {
  return returnTo + encodeURIComponent(JSON.stringify(payload))
}
