// Runs on oauth/callback.html. YNAB redirects here with the token in the URL fragment, which
// must not reach the config page's own routing. Store it, then go back to the page with the
// original query so return_to and the initial values survive.
import { parseCallback } from './lib/oauth'
import { readSearch, readState, saveResult } from './lib/session'

const r = parseCallback(location.hash, location.search, readState(sessionStorage))
saveResult(
  sessionStorage,
  r.ok ? { token: r.token, expiresAt: Date.now() + r.expiresIn * 1000 } : { error: r.error },
)
// replace(): the fragment with the token must not stay in history.
location.replace(new URL(import.meta.env.BASE_URL, location.origin).href + readSearch(sessionStorage))
