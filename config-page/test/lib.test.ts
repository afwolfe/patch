import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EMOJI_CODES, MAX_CANNED, MAX_CANNED_LEN, buildPayload, closeUrl, normalizeCannedMessages, normalizeContacts,
  normalizeEmoji, parseSettings, rowErrors,
} from '../src/lib/settings.ts'
import {
  REDIRECT_URI, SHARED_CLIENT_ID, buildAuthorizeUrl, buildGraphAuth, makeCodeChallenge, normalizeCustomClientId,
  parseCallback, randomString,
} from '../src/lib/oauth.ts'

const GUID = '11111111-2222-3333-4444-555555555555'

test('emoji: only codes the watch font draws survive', () => {
  assert.equal(normalizeEmoji(' 1f603 '), '1F603')
  assert.equal(normalizeEmoji('1F680'), '')
  assert.equal(normalizeEmoji(undefined), '')
  assert.ok(EMOJI_CODES.includes('1F44D'))
})

test('contacts: trims, coerces, keeps blanks like the old page, drops unsupported emoji', () => {
  assert.deepEqual(normalizeContacts([{ name: ' Eric ', phone: ' 217 ', emoji: '1f44d' }, null, { name: 5, emoji: 'zz' }]), [
    { name: 'Eric', phone: '217', emoji: '1F44D' },
    { name: '', phone: '', emoji: '' },
    { name: '5', phone: '', emoji: '' },
  ])
  assert.deepEqual(normalizeContacts('nope'), [])
})

test('canned: strips newlines, drops blanks, caps length and count', () => {
  assert.deepEqual(normalizeCannedMessages([' a\nb ', '', '  ', { text: 'obj' }, 7 as never]), ['a b', 'obj'])
  const long = 'x'.repeat(MAX_CANNED_LEN + 10)
  assert.equal(normalizeCannedMessages([long])[0].length, MAX_CANNED_LEN)
  const many = Array.from({ length: 15 }, (_, i) => `m${i}`)
  assert.equal(normalizeCannedMessages(many).length, MAX_CANNED)
  assert.deepEqual(normalizeCannedMessages(undefined), [])
})

test('parseSettings: defaults, coercion and passthrough of graph/graphAuth', () => {
  const s = parseSettings({ contacts: [{ name: 'A', phone: '1' }], cannedMessages: ['hi'], graph: { clientId: 'c' }, targetEmail: 'a@b.c', quitAfterSend: 1 })
  if (!s) throw new Error("null")
  assert.deepEqual(s.contacts, [{ name: 'A', phone: '1', emoji: '' }])
  assert.deepEqual(s.graph, { clientId: 'c' })
  assert.equal(s.graphAuth, null)
  assert.equal(s.quitAfterSend, true)
  assert.equal(s.allLowercase, false)
  assert.equal(parseSettings(null), null)
  assert.equal(parseSettings('x'), null)
})

test('rowErrors: blank rows pass, half-filled rows are flagged', () => {
  const rows = [
    { id: 'a', name: '', phone: '', emoji: '' },
    { id: 'b', name: 'Eric', phone: '', emoji: '' },
    { id: 'c', name: '', phone: '123', emoji: '' },
    { id: 'd', name: 'Ok', phone: '1', emoji: '' },
  ]
  assert.deepEqual(rowErrors(rows), { b: 'Add a phone number.', c: 'Add a name.' })
})

test('payload: frozen key set and order, blank rows dropped', () => {
  const p = buildPayload({
    contacts: [
      { id: '1', name: ' Eric ', phone: '217', emoji: '1F44D' },
      { id: '2', name: '', phone: '', emoji: '1F44D' },
    ],
    canned: [{ id: 'x', text: ' On my way\n' }, { id: 'y', text: ' ' }],
    targetEmail: ' me@outlook.com ',
    quitAfterSend: true, allLowercase: false, removeTrailingPeriod: true,
  }, { clientId: 'c' }, null)
  assert.deepEqual(Object.keys(p), ['contacts', 'cannedMessages', 'graph', 'targetEmail', 'quitAfterSend', 'allLowercase', 'removeTrailingPeriod'])
  assert.deepEqual(p, {
    contacts: [{ name: 'Eric', phone: '217', emoji: '1F44D' }],
    cannedMessages: ['On my way'],
    graph: { clientId: 'c' },
    targetEmail: 'me@outlook.com',
    quitAfterSend: true, allLowercase: false, removeTrailingPeriod: true,
  })
})

test('payload: graphAuth appended only when a code is pending', () => {
  const d = { contacts: [], canned: [], targetEmail: '', quitAfterSend: false, allLowercase: false, removeTrailingPeriod: false }
  const ga = buildGraphAuth('CODE', 'V', 'S', GUID, 'common', 'scope')
  assert.deepEqual(Object.keys(buildPayload(d, {}, ga)).at(-1), 'graphAuth')
  assert.equal('graphAuth' in buildPayload(d, {}, null), false)
  assert.deepEqual(ga, { code: 'CODE', codeVerifier: 'V', state: 'S', redirectUri: REDIRECT_URI, clientId: GUID, tenantId: 'common', scope: 'scope' })
})

test('redirect URI is the published Pages URL', () => {
  assert.equal(REDIRECT_URI, 'https://afwolfe.github.io/patch/')
})

test('custom client id: GUID only, shared id and placeholders mean none', () => {
  assert.equal(normalizeCustomClientId(` ${GUID} `), GUID)
  for (const bad of ['', SHARED_CLIENT_ID, 'YOUR_ENTRA_APP_CLIENT_ID_HERE', 'your_x', 'not-a-guid', undefined])
    assert.equal(normalizeCustomClientId(bad), '', String(bad))
})

test('PKCE: verifier alphabet and S256 challenge', async () => {
  assert.match(randomString(64), /^[A-Za-z0-9\-._~]{64}$/)
  // RFC 7636 appendix B vector
  const r = await makeCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
  assert.deepEqual(r, { challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', method: 'S256' })
})

test('authorize URL matches the old page parameters and order', () => {
  const u = buildAuthorizeUrl({ clientId: GUID, tenant: 'common', scope: 'a b', state: 'st', challenge: 'ch', method: 'S256' })
  assert.equal(
    u,
    `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${GUID}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&scope=a%20b&response_mode=query&state=st&code_challenge=ch&code_challenge_method=S256`,
  )
})

test('callback: nothing to do without code or error', () => {
  assert.equal(parseCallback('', 'S', 'V'), null)
  assert.equal(parseCallback('?settings=%7B%7D', 'S', 'V'), null)
})

test('callback: success returns code, state and verifier', () => {
  assert.deepEqual(parseCallback('?code=C&state=S', 'S', 'V'), { ok: true, code: 'C', state: 'S', codeVerifier: 'V' })
})

test('callback: errors', () => {
  assert.deepEqual(parseCallback('?error=access_denied&error_description=No%20thanks', 'S', 'V'), { ok: false, error: 'Authentication failed: No thanks' })
  assert.deepEqual(parseCallback('?error=boom', 'S', 'V'), { ok: false, error: 'Authentication failed: boom' })
  assert.deepEqual(parseCallback('?code=C&state=S', null, 'V'), { ok: false, error: 'Missing OAuth session state. Please sign in again.' })
  assert.deepEqual(parseCallback('?code=C&state=X', 'S', 'V'), { ok: false, error: 'OAuth state mismatch. Please sign in again.' })
  assert.deepEqual(parseCallback('?code=C', 'S', 'V'), { ok: false, error: 'OAuth state mismatch. Please sign in again.' })
  assert.deepEqual(parseCallback('?code=C&state=S', 'S', null), { ok: false, error: 'Missing PKCE verifier. Please sign in again.' })
})

test('closeUrl: pebblejs scheme followed by the encoded JSON', () => {
  assert.equal(closeUrl({ a: 'x y' }), 'pebblejs://close#' + encodeURIComponent('{"a":"x y"}'))
})

test('sign out: payload flags logout and never carries an auth code', async () => {
  const { buildSignOutPayload } = await import('../src/lib/settings.ts')
  const draft = { contacts: [], canned: [], targetEmail: '', quitAfterSend: false, allLowercase: false, removeTrailingPeriod: false }
  const p = buildSignOutPayload(draft, { clientId: 'x' }) as Record<string, unknown>
  assert.equal(p.logout, true)
  assert.equal('graphAuth' in p, false)
  assert.deepEqual(p.graph, { clientId: 'x' })
})
