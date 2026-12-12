import { useState } from 'react'
import { launch, returned } from '@/lib/boot'
import { buildPayload, type TokenChange } from '@/lib/handoff'
import { buildAuthorizeUrl, newState } from '@/lib/oauth'
import { saveBeforeRedirect } from '@/lib/session'
import type { Settings } from '@/lib/settings'

const CLIENT_ID = import.meta.env.VITE_YNAB_CLIENT_ID ?? ''
export const signInConfigured = CLIENT_ID !== '' && !CLIENT_ID.startsWith('your-')

export type AuthStatus =
  /** No token, or the user signed out here and Save will clear it. */
  | 'signedOut'
  /** The phone holds a token. */
  | 'signedIn'
  /** The phone holds an OAuth token that has run out (2 hours, no refresh). */
  | 'expired'
  /** Signed in on this page; Save sends the token to the phone. */
  | 'pending'

export interface Auth {
  status: AuthStatus
  kind: 'oauth' | 'pat' | null
  /** Seconds the phone-held OAuth token has left, from when the page opened. */
  secondsLeft: number
  error: string | null
  pat: string
  setPat: (v: string) => void
  signIn: (draft: Settings) => void
  signOut: () => void
  /** Whether Save would change the token. */
  changed: boolean
  payload: (s: Settings) => Record<string, unknown>
}

export function useAuth(): Auth {
  const [pending, setPending] = useState(returned.pending)
  const [cleared, setCleared] = useState(false)
  const [pat, setPat] = useState('')
  const [error, setError] = useState(returned.error)

  const held = launch.authKind
  let status: AuthStatus = 'signedOut'
  if (pending) status = 'pending'
  else if (!cleared && held === 'oauth') status = launch.expiresIn > 0 ? 'signedIn' : 'expired'
  else if (!cleared && held === 'pat') status = 'signedIn'
  const kind = pending ? 'oauth' : cleared ? null : held === 'none' ? null : held

  const token = pat.trim()
  const change = (): TokenChange => {
    if (cleared && !pending && !token) return { clear: true }
    if (pending) {
      return { token: pending.token, kind: 'oauth', expiresIn: Math.floor((pending.expiresAt - Date.now()) / 1000) }
    }
    if (token) return { token, kind: 'pat' }
    return {}
  }

  return {
    status,
    kind,
    secondsLeft: launch.expiresIn,
    error,
    pat,
    setPat,
    changed: cleared || pending !== null || token !== '',
    signIn: (draft) => {
      if (!signInConfigured) {
        setError('Sign-in is not set up in this build.')
        return
      }
      const state = newState()
      saveBeforeRedirect(sessionStorage, state, location.search, draft)
      const redirect = new URL(`${import.meta.env.BASE_URL}oauth/callback.html`, location.origin).href
      location.assign(buildAuthorizeUrl(CLIENT_ID, redirect, state))
    },
    signOut: () => {
      setPending(null)
      setPat('')
      setError(null)
      setCleared(held !== 'none')
    },
    payload: (s) => buildPayload(s, change()),
  }
}
