// Read once at load, before React renders: the sign-in result is consumed from sessionStorage
// and must not be read twice (StrictMode runs effects twice).
import { parseLaunch } from './handoff'
import { consumeReturn } from './session'

export const launch = parseLaunch(location.search)
export const returned = consumeReturn(sessionStorage, Date.now())
