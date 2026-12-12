// Microsoft identity platform, authorization code + PKCE. The page only obtains the code; PKJS
// redeems it. Behavior mirrors the old docs/index.html.
export const SHARED_CLIENT_ID = 'b9260194-8028-48ae-8907-e30182eda409'
export const DEFAULT_TENANT = 'common'
export const DEFAULT_SCOPE = 'https://graph.microsoft.com/Mail.Send offline_access'
// Registered with Entra and hard-coded in PKJS (OAUTH_CONFIG.redirectUri). Never derive it from location.
export const REDIRECT_URI = 'https://afwolfe.github.io/patch/'

const GUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

/** The custom Entra client ID, or '' when the value is empty, a placeholder, the shared ID or not a GUID. */
export function normalizeCustomClientId(value: unknown): string {
  const v = String(value || '').trim()
  if (!v || v === SHARED_CLIENT_ID || /^YOUR_/i.test(v) || !GUID.test(v)) return ''
  return v
}

export function randomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const arr = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(arr, (b) => chars[b % chars.length]).join('')
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function makeCodeChallenge(verifier: string): Promise<{ challenge: string; method: 'S256' | 'plain' }> {
  // shortcut: plain fallback for contexts without SubtleCrypto, as the old page had.
  if (!crypto.subtle) return { challenge: verifier, method: 'plain' }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { challenge: toBase64Url(new Uint8Array(digest)), method: 'S256' }
}

export function buildAuthorizeUrl(o: {
  clientId: string
  tenant: string
  scope: string
  state: string
  challenge: string
  method: string
}): string {
  const e = encodeURIComponent
  return (
    `https://login.microsoftonline.com/${e(o.tenant)}/oauth2/v2.0/authorize` +
    `?client_id=${e(o.clientId)}&response_type=code&redirect_uri=${e(REDIRECT_URI)}&scope=${e(o.scope)}` +
    `&response_mode=query&state=${e(o.state)}&code_challenge=${e(o.challenge)}&code_challenge_method=${e(o.method)}`
  )
}

export type CallbackResult =
  | { ok: true; code: string; state: string; codeVerifier: string }
  | { ok: false; error: string }

/** Reads the redirect query. null when the URL is not an OAuth return. */
export function parseCallback(search: string, expectedState: string | null, verifier: string | null): CallbackResult | null {
  const q = new URLSearchParams(search)
  const error = q.get('error')
  const code = q.get('code')
  if (error) return { ok: false, error: `Authentication failed: ${q.get('error_description') || error}` }
  if (!code) return null
  if (!expectedState) return { ok: false, error: 'Missing OAuth session state. Please sign in again.' }
  const state = q.get('state')
  if (!state || state !== expectedState) return { ok: false, error: 'OAuth state mismatch. Please sign in again.' }
  if (!verifier) return { ok: false, error: 'Missing PKCE verifier. Please sign in again.' }
  return { ok: true, code, state, codeVerifier: verifier }
}

export function buildGraphAuth(code: string, codeVerifier: string, state: string, clientId: string, tenantId: string, scope: string) {
  return { code, codeVerifier, state, redirectUri: REDIRECT_URI, clientId, tenantId, scope }
}
