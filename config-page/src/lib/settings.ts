// The JSON that crosses the phone boundary. Shape and key order match what PKJS stores
// (src/pkjs/index.js buildConfigPageSettingsPayload) and what `webviewclosed` reads back.
export const MAX_CANNED = 10
export const MAX_CANNED_LEN = 140

export const EMOJI_DEFAULT = '1F603'
// Code points the watch font can draw. See docs/SUPPORTED-EMOJI.txt.
export const EMOJI_CODES = [
  '1F601', '1F602', '1F603', '1F604', '1F605', '1F606', '1F609', '1F60A',
  '1F60B', '1F60C', '1F60D', '1F60F', '1F612', '1F613', '1F614', '1F616',
  '1F618', '1F61A', '1F61C', '263A', '1F607', '1F608', '1F60E', '1F610',
  '1F611', '1F615', '1F617', '1F619', '1F61B', '1F61F', '1F626', '1F627',
  '1F62C', '1F62E', '1F62F', '1F634', '1F636', '1F425', '2764', '1F493',
  '1F61D', '1F61E', '1F620', '1F621', '1F622', '1F623', '1F624', '1F625',
  '1F628', '1F629', '1F62A', '1F62B', '1F62D', '1F630', '1F631', '1F632',
  '1F633', '1F635', '1F637', '1F600', '1F494', '1F495', '1F496', '1F497',
  '1F498', '1F49D', '1F49E', '1F49F', '1F37A', '1F37B', '1F389', '270B',
  '270C', '1F44D', '1F44E', '1F64F', '1F4A9',
]

export interface Contact {
  name: string
  phone: string
  /** Hex code point from EMOJI_CODES, or '' for the default. */
  emoji: string
}
export interface GraphAuth {
  code: string
  codeVerifier: string
  state: string
  redirectUri: string
  clientId: string
  tenantId: string
  scope: string
}
/** Wire shape, as the phone sends it in `?settings=`. */
export interface Settings {
  contacts: Contact[]
  cannedMessages: string[]
  graph: Record<string, unknown>
  graphAuth: GraphAuth | null
  targetEmail: string
  quitAfterSend: boolean
  allLowercase: boolean
  removeTrailingPeriod: boolean
}

/** What the form edits. Rows carry an id so drag and drop has a stable key. */
export interface ContactRow extends Contact {
  id: string
}
export interface CannedRow {
  id: string
  text: string
}
export interface Draft {
  contacts: ContactRow[]
  canned: CannedRow[]
  targetEmail: string
  quitAfterSend: boolean
  allLowercase: boolean
  removeTrailingPeriod: boolean
}

export function normalizeEmoji(code: unknown): string {
  const v = String(code ?? '').trim().toUpperCase()
  return EMOJI_CODES.includes(v) ? v : ''
}

export function normalizeContacts(contacts: unknown): Contact[] {
  if (!Array.isArray(contacts)) return []
  return contacts.map((c) => {
    const o = (c ?? {}) as Record<string, unknown>
    return {
      name: String(o.name || '').trim(),
      phone: String(o.phone || '').trim(),
      emoji: normalizeEmoji(o.emoji),
    }
  })
}

export function normalizeCannedMessages(messages: unknown): string[] {
  if (!Array.isArray(messages)) return []
  const out: string[] = []
  for (const raw of messages) {
    const v = typeof raw === 'string' ? raw : (raw as { text?: unknown } | null)?.text
    const text = String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_CANNED_LEN)
    if (!text) continue
    out.push(text)
    if (out.length >= MAX_CANNED) break
  }
  return out
}

export function parseSettings(obj: unknown): Settings | null {
  if (!obj || typeof obj !== 'object') return null
  const o = obj as Record<string, unknown>
  return {
    contacts: normalizeContacts(o.contacts),
    cannedMessages: normalizeCannedMessages(o.cannedMessages),
    graph: (o.graph as Record<string, unknown>) || {},
    graphAuth: (o.graphAuth as GraphAuth) || null,
    targetEmail: String(o.targetEmail || ''),
    quitAfterSend: !!o.quitAfterSend,
    allLowercase: !!o.allLowercase,
    removeTrailingPeriod: !!o.removeTrailingPeriod,
  }
}

/** Fully blank rows are dropped silently. A row with only one of name and phone blocks Save. */
export function rowErrors(rows: ContactRow[]): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const r of rows) {
    const name = r.name.trim()
    const phone = r.phone.trim()
    if (name && !phone) errors[r.id] = 'Add a phone number.'
    else if (phone && !name) errors[r.id] = 'Add a name.'
  }
  return errors
}

export function buildPayload(d: Draft, graph: Record<string, unknown>, graphAuth: GraphAuth | null) {
  const payload: Record<string, unknown> = {
    contacts: normalizeContacts(d.contacts.filter((c) => c.name.trim() && c.phone.trim())),
    cannedMessages: normalizeCannedMessages(d.canned.map((c) => c.text)),
    graph,
    targetEmail: d.targetEmail.trim(),
    quitAfterSend: d.quitAfterSend,
    allLowercase: d.allLowercase,
    removeTrailingPeriod: d.removeTrailingPeriod,
  }
  if (graphAuth?.code) payload.graphAuth = graphAuth
  return payload
}

export function closeUrl(payload: unknown): string {
  return 'pebblejs://close#' + encodeURIComponent(JSON.stringify(payload))
}

/** Same as buildPayload plus `logout`, which makes PKJS delete the stored tokens. Never carries a pending code. */
export function buildSignOutPayload(d: Draft, graph: Record<string, unknown>) {
  return { ...buildPayload(d, graph, null), logout: true }
}
