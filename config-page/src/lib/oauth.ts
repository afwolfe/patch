// YNAB OAuth, implicit grant. YNAB's docs list client_secret on every token request, even with
// PKCE, so the code grant cannot run without a server. See DECISIONS.md.
export const AUTHORIZE_URL = 'https://app.ynab.com/oauth/authorize'
export const SCOPE = 'read-only'
/** YNAB tokens last 7200 s. Used when the response omits expires_in. */
export const DEFAULT_EXPIRES_IN = 7200
const MAX_EXPIRES_IN = 86400

export function newState(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function buildAuthorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: SCOPE,
    state,
  })
  return `${AUTHORIZE_URL}?${q}`
}

export type CallbackResult =
  | { ok: true; token: string; expiresIn: number }
  | { ok: false; error: string }

/** Reads the redirect. YNAB returns the token in the fragment; an error may arrive in the query. */
export function parseCallback(hash: string, search: string, expectedState: string | null): CallbackResult {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const s = new URLSearchParams(search)
  const get = (k: string) => h.get(k) ?? s.get(k)
  if (!expectedState || get('state') !== expectedState) {
    return { ok: false, error: 'Sign-in could not be verified. Try again.' }
  }
  const err = get('error')
  if (err) {
    return { ok: false, error: err === 'access_denied' ? 'Sign-in was cancelled.' : 'YNAB refused the sign-in.' }
  }
  const token = h.get('access_token')
  if (!token) return { ok: false, error: 'YNAB did not return a token. Try again.' }
  const n = Number(h.get('expires_in'))
  const expiresIn = Number.isFinite(n) && n > 0 && n <= MAX_EXPIRES_IN ? Math.floor(n) : DEFAULT_EXPIRES_IN
  return { ok: true, token, expiresIn }
}
