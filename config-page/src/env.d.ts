/// <reference types="vite/client" />
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Public OAuth Client ID. Never a secret. */
  readonly VITE_YNAB_CLIENT_ID?: string
}
