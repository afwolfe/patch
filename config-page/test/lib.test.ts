import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPayload, closeUrl, parseLaunch, safeReturnTo, DEFAULT_RETURN_TO } from '../src/lib/handoff.ts'
import { buildAuthorizeUrl, newState, parseCallback } from '../src/lib/oauth.ts'
import { consumeReturn, saveBeforeRedirect, saveResult } from '../src/lib/session.ts'

class Mem {
  m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

test('return_to: default, pebble scheme and loopback pass; others fall back', () => {
  assert.equal(safeReturnTo(null), DEFAULT_RETURN_TO)
  assert.equal(safeReturnTo('pebblejs://close#'), 'pebblejs://close#')
  assert.equal(safeReturnTo('http://localhost:8080/close?'), 'http://localhost:8080/close?')
  assert.equal(safeReturnTo('http://127.0.0.1:5000/x#'), 'http://127.0.0.1:5000/x#')
  for (const bad of ['https://evil.example/', 'http://evil.example/', 'javascript:alert(1)', 'http://localhost@evil.example/', 'pebblejs://other#', 'nonsense'])
    assert.equal(safeReturnTo(bad), DEFAULT_RETURN_TO, bad)
})

test('parseLaunch reads toggles, auth state and return_to', () => {
  const l = parseLaunch('?SettingShowCC=1&SettingStripEmoji=0&AuthKind=oauth&ExpiresIn=600&return_to=http%3A%2F%2Flocalhost%3A1%2Fc%3F')
  assert.deepEqual(l.settings, { showCC: true, stripEmoji: false })
  assert.equal(l.authKind, 'oauth')
  assert.equal(l.expiresIn, 600)
  assert.equal(l.returnTo, 'http://localhost:1/c?')
})

test('parseLaunch defaults match the phone defaults', () => {
  const l = parseLaunch('')
  assert.deepEqual(l.settings, { showCC: false, stripEmoji: true })
  assert.equal(l.authKind, 'none')
  assert.equal(l.expiresIn, 0)
  assert.equal(parseLaunch('?AuthKind=bogus&ExpiresIn=-4').authKind, 'none')
})

test('payload: settings only, OAuth token, PAT, clear wins', () => {
  const s = { showCC: true, stripEmoji: false }
  assert.deepEqual(buildPayload(s, {}), { SettingShowCC: true, SettingStripEmoji: false })
  assert.deepEqual(buildPayload(s, { token: 't', kind: 'oauth', expiresIn: 70 }), {
    SettingShowCC: true, SettingStripEmoji: false, SettingToken: 't', SettingTokenKind: 'oauth', SettingExpiresIn: 70,
  })
  assert.equal(buildPayload(s, { token: 'p', kind: 'pat' }).SettingExpiresIn, undefined)
  const c = buildPayload(s, { clear: true, token: 't' })
  assert.equal(c.SettingClearToken, true)
  assert.equal(c.SettingToken, undefined)
})

test('closeUrl encodes the JSON after the prefix', () => {
  const u = closeUrl(DEFAULT_RETURN_TO, { a: 'x y' })
  assert.equal(u, 'pebblejs://close#' + encodeURIComponent('{"a":"x y"}'))
})

test('authorize URL asks for a read-only token with state', () => {
  const u = new URL(buildAuthorizeUrl('cid', 'https://h/oauth/callback.html', 'st'))
  assert.equal(u.origin + u.pathname, 'https://app.ynab.com/oauth/authorize')
  assert.equal(u.searchParams.get('response_type'), 'token')
  assert.equal(u.searchParams.get('scope'), 'read-only')
  assert.equal(u.searchParams.get('state'), 'st')
  assert.equal(u.searchParams.get('redirect_uri'), 'https://h/oauth/callback.html')
  assert.match(newState(), /^[0-9a-f]{32}$/)
  assert.notEqual(newState(), newState())
})

test('callback: success, state mismatch, missing state, denied, no token', () => {
  assert.deepEqual(parseCallback('#access_token=T&token_type=bearer&expires_in=7200&state=S', '', 'S'), { ok: true, token: 'T', expiresIn: 7200 })
  assert.deepEqual(parseCallback('#access_token=T&state=S', '', 'S'), { ok: true, token: 'T', expiresIn: 7200 })
  assert.equal(parseCallback('#access_token=T&state=X', '', 'S').ok, false)
  assert.equal(parseCallback('#access_token=T', '', 'S').ok, false)
  assert.equal(parseCallback('#access_token=T&state=S', '', null).ok, false)
  const d = parseCallback('', '?error=access_denied&state=S', 'S')
  assert.deepEqual(d, { ok: false, error: 'Sign-in was cancelled.' })
  assert.equal(parseCallback('#state=S', '', 'S').ok, false)
  assert.equal((parseCallback('#access_token=T&state=S&expires_in=99999999', '', 'S') as { expiresIn: number }).expiresIn, 7200)
})

test('session: result is consumed once and the token is gone afterwards', () => {
  const s = new Mem() as unknown as Storage
  const draft = { showCC: true, stripEmoji: false }
  saveBeforeRedirect(s, 'S', '?x=1', draft)
  saveResult(s, { token: 'T', expiresAt: 5000 })
  const r = consumeReturn(s, 1000)
  assert.deepEqual(r.draft, draft)
  assert.deepEqual(r.pending, { token: 'T', expiresAt: 5000 })
  assert.deepEqual(consumeReturn(s, 1000), { draft: null, pending: null, error: null })
  assert.ok(![...(s as unknown as Mem).m.values()].some((v) => v.includes('T"')))
})

test('session: an expired or errored result gives no token', () => {
  const s = new Mem() as unknown as Storage
  saveResult(s, { token: 'T', expiresAt: 10 })
  assert.equal(consumeReturn(s, 1000).pending, null)
  saveResult(s, { error: 'nope' })
  assert.equal(consumeReturn(s, 1000).error, 'nope')
})
