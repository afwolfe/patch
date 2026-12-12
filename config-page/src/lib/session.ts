// State that survives the round trip to YNAB, in sessionStorage. The token is read once and
// removed, so it never outlives the page that will send it to the phone.
import type { Settings } from './settings.ts'

const K_STATE = 'oauth:state'
const K_DRAFT = 'oauth:draft'
const K_SEARCH = 'oauth:search'
const K_RESULT = 'oauth:result'

export interface Pending {
  token: string
  /** epoch ms */
  expiresAt: number
}
export interface Returned {
  draft: Settings | null
  pending: Pending | null
  error: string | null
}

export function saveBeforeRedirect(s: Storage, state: string, search: string, draft: Settings) {
  s.setItem(K_STATE, state)
  s.setItem(K_SEARCH, search)
  s.setItem(K_DRAFT, JSON.stringify(draft))
}

export function readState(s: Storage): string | null {
  return s.getItem(K_STATE)
}

/** The query to restore on the config page, so return_to and the initial values survive. */
export function readSearch(s: Storage): string {
  return s.getItem(K_SEARCH) ?? ''
}

export function saveResult(s: Storage, r: { token: string; expiresAt: number } | { error: string }) {
  s.removeItem(K_STATE)
  s.setItem(K_RESULT, JSON.stringify(r))
}

function isSettings(v: unknown): v is Settings {
  const o = v as Settings
  return !!o && typeof o.showCC === 'boolean' && typeof o.stripEmoji === 'boolean'
}

export function consumeReturn(s: Storage, now: number): Returned {
  const out: Returned = { draft: null, pending: null, error: null }
  const raw = s.getItem(K_RESULT)
  if (!raw) return out
  try {
    const d: unknown = JSON.parse(s.getItem(K_DRAFT) ?? 'null')
    if (isSettings(d)) out.draft = d
    const r = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown; error?: unknown }
    if (typeof r.token === 'string' && typeof r.expiresAt === 'number' && r.expiresAt > now) {
      out.pending = { token: r.token, expiresAt: r.expiresAt }
    } else if (typeof r.error === 'string') {
      out.error = r.error
    }
  } catch {
    out.error = 'Sign-in could not be read. Try again.'
  }
  for (const k of [K_RESULT, K_DRAFT, K_SEARCH, K_STATE]) s.removeItem(k)
  return out
}
