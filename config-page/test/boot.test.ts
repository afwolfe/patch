import test from 'node:test'
import assert from 'node:assert/strict'
import { visibleErrors } from '../src/lib/last-errors.ts'

// boot.ts reads browser globals at import time, so stub them before loading it.
async function loadLaunch(search: string) {
  const store = new Map<string, string>()
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }
  Object.assign(globalThis, {
    location: { search, pathname: '/config' },
    history: { replaceState() {} },
    document: { title: '' },
    localStorage: storage,
    sessionStorage: storage,
  })
  const { launch } = await import(`../src/lib/boot.ts?search=${encodeURIComponent(search)}`)
  return launch as { authError: string; sendError: string; authState: number }
}

test('boot: error params default to empty strings when absent', async () => {
  const launch = await loadLaunch('?auth_state=0')
  assert.equal(launch.authError, '')
  assert.equal(launch.sendError, '')
})

test('boot: error params are read verbatim', async () => {
  const launch = await loadLaunch(
    '?auth_state=0&auth_error=' + encodeURIComponent('invalid_grant (HTTP 400) AADSTS70008: The refresh token expired') +
      '&send_error=' + encodeURIComponent('HTTP 403: ErrorAccessDenied: Access is denied. (1/2/2026, 3:04:05 PM)'),
  )
  assert.equal(launch.authError, 'invalid_grant (HTTP 400) AADSTS70008: The refresh token expired')
  assert.equal(launch.sendError, 'HTTP 403: ErrorAccessDenied: Access is denied. (1/2/2026, 3:04:05 PM)')
  assert.equal(launch.authState, 0)
})

test('visibleErrors: auth error shows only when signed out', () => {
  assert.deepEqual(visibleErrors({ signedIn: false, authError: 'x', sendError: '' }), { auth: 'x', send: null })
  assert.deepEqual(visibleErrors({ signedIn: true, authError: 'x', sendError: '' }), { auth: null, send: null })
})

test('visibleErrors: nothing shown when params are missing', () => {
  assert.deepEqual(visibleErrors({ signedIn: false, authError: '', sendError: '' }), { auth: null, send: null })
})

test('visibleErrors: send error shows regardless of sign-in state', () => {
  assert.deepEqual(visibleErrors({ signedIn: true, authError: '', sendError: 'HTTP 500: x: y (t)' }), {
    auth: null,
    send: 'HTTP 500: x: y (t)',
  })
})
