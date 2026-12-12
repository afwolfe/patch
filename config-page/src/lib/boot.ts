// Runs once at load, before React renders. The OAuth return is consumed here (verifier and state
// are removed from sessionStorage) so StrictMode's double render cannot read it twice.
import {
  DEFAULT_SCOPE, DEFAULT_TENANT, REDIRECT_URI, SHARED_CLIENT_ID, buildGraphAuth, normalizeCustomClientId, parseCallback,
} from './oauth.ts'
import { parseSettings, type Settings } from './settings.ts'

export const KEY_DRAFT = 'send_message_settings_draft'
export const KEY_VERIFIER = 'send_message_pkce_verifier'
export const KEY_STATE = 'send_message_oauth_state'
export const KEY_CUSTOM_CLIENT = 'send_message_custom_client_id'
const KEY_LEGACY_CLIENT = 'send_message_client_id'

export function saveCustomClientId(id: string) {
  if (id) localStorage.setItem(KEY_CUSTOM_CLIENT, id)
  else localStorage.removeItem(KEY_CUSTOM_CLIENT)
  localStorage.removeItem(KEY_LEGACY_CLIENT)
}

function parseJson(raw: string | null): Settings | null {
  if (!raw) return null
  try {
    return parseSettings(JSON.parse(raw))
  } catch {
    return null
  }
}

const q = new URLSearchParams(location.search)

// The phone's settings win over a leftover draft, as in the old page.
const fromQuery = parseJson(q.get('settings'))
const fromDraft = fromQuery ? null : parseJson(sessionStorage.getItem(KEY_DRAFT))
const base: Settings = fromQuery ??
  fromDraft ?? parseSettings({})!

export const customClientId =
  normalizeCustomClientId(q.get('client_id')) ||
  normalizeCustomClientId(localStorage.getItem(KEY_CUSTOM_CLIENT) || localStorage.getItem(KEY_LEGACY_CLIENT))
saveCustomClientId(customClientId)

const tenant = (q.get('tenant') || DEFAULT_TENANT).trim()
const scope = (q.get('scope') || DEFAULT_SCOPE).trim()

export let authError: string | null = null

const cb = parseCallback(location.search, sessionStorage.getItem(KEY_STATE), sessionStorage.getItem(KEY_VERIFIER))
if (cb?.ok) {
  const clientId = customClientId || SHARED_CLIENT_ID
  base.graph = { ...base.graph, clientId, tenantId: tenant, redirectUri: REDIRECT_URI, scope }
  base.graphAuth = buildGraphAuth(cb.code, cb.codeVerifier, cb.state, clientId, tenant, scope)
  sessionStorage.removeItem(KEY_VERIFIER)
  sessionStorage.removeItem(KEY_STATE)
  sessionStorage.setItem(KEY_DRAFT, JSON.stringify(base))
  // Drop code and state from the URL so a reload does not replay them.
  history.replaceState({}, document.title, location.pathname)
} else if (cb) {
  authError = cb.error
}

export const launch = {
  settings: base,
  /** Unsaved edits carried through the sign-in redirect. */
  fromDraft: fromDraft !== null,
  /** 1 when PKJS holds a usable token. Anything else needs a sign-in. */
  authState: Number(q.get('auth_state')),
  /** Last auth failure from PKJS, set only while reauth is required. Empty when absent. */
  authError: q.get('auth_error') ?? '',
  /** Last Graph sendMail failure from PKJS. Empty when the last send succeeded. */
  sendError: q.get('send_error') ?? '',
  tenant,
  scope,
}
