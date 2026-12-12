import { useState } from 'react'
import { KEY_DRAFT, KEY_STATE, KEY_VERIFIER, authError, customClientId, launch, saveCustomClientId } from '@/lib/boot'
import {
  SHARED_CLIENT_ID, buildAuthorizeUrl, makeCodeChallenge, normalizeCustomClientId, randomString,
} from '@/lib/oauth'

export function useAuth(draftPayload: () => Record<string, unknown>) {
  const [error, setError] = useState<string | null>(authError)
  const [clientInput, setClientInput] = useState(customClientId)

  async function signIn() {
    setError(null)
    const typed = clientInput.trim()
    const custom = normalizeCustomClientId(typed)
    if (typed && !custom) {
      setError('Enter a valid custom Client ID (GUID) or clear the field to use the shared app.')
      return
    }
    saveCustomClientId(custom)
    sessionStorage.setItem(KEY_DRAFT, JSON.stringify(draftPayload()))
    const verifier = randomString(64)
    const state = randomString(32)
    sessionStorage.setItem(KEY_VERIFIER, verifier)
    sessionStorage.setItem(KEY_STATE, state)
    try {
      const { challenge, method } = await makeCodeChallenge(verifier)
      location.href = buildAuthorizeUrl({
        clientId: custom || SHARED_CLIENT_ID, tenant: launch.tenant, scope: launch.scope, state, challenge, method,
      })
    } catch {
      setError('Failed to generate PKCE challenge.')
    }
  }

  return { error, clientInput, setClientInput, signIn }
}
