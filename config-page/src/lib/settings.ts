/** Same keys the phone stores. See src/pkjs/config.js. */
export interface Settings {
  showCC: boolean
  stripEmoji: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  showCC: false,
  stripEmoji: true,
}

export const APP = {
  name: 'Glance for YNAB',
  version: __APP_VERSION__,
  description: 'Read-only YNAB plan viewer for Pebble. Changes apply when you save.',
  repo: 'https://github.com/afwolfe/glance-for-ynab',
  // Built from docs/privacy-policy.md by vite.config.ts. This is the URL registered with YNAB.
  privacy: 'https://afwolfe.github.io/glance-for-ynab/privacy-policy.html',
}
