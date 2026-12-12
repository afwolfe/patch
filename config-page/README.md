# Config page

Hosted settings page for Glance for YNAB. The phone opens it with `Pebble.openURL` (see `src/pkjs/config.js`), the user signs in with YNAB and edits settings, and Save returns the result to the phone by navigating to `pebblejs://close#<JSON>`.

Vite, React 19, Tailwind v4 and hand-written shadcn-style components (Radix). Static output on GitHub Pages: no server, no secret.

## Run

```sh
cp .env.example .env.local   # set VITE_YNAB_CLIENT_ID
npm ci
npm run dev                  # http://localhost:5173/glance-for-ynab/
npm test                     # handoff, OAuth and session logic (node:test)
npm run lint
npm run build                # dist/, served under /glance-for-ynab/
```

- Initial values come from the query, as the phone sends them: `SettingShowCC=1&SettingStripEmoji=0&AuthKind=none|oauth|pat&ExpiresIn=<s>`. Try `?AuthKind=oauth&ExpiresIn=3000` in the dev server.
- `return_to` defaults to `pebblejs://close#`. The emulator's `http://localhost...` value is accepted. Any other value is ignored.
- The style sheet is at `#/kit` in the dev server only. `?theme=light` switches theme.
- Tokens: `src/theme.css`, sources in `docs/design-tokens.md`. Screenshots: `docs/screenshots/`.

## Sign-in

Implicit grant, redirect to `oauth/callback.html` (`src/callback.ts`). The page keeps the state value, the unsaved settings and the token in `sessionStorage` for the round trip, reads them once and removes them. See `DECISIONS.md` for why this is not the authorization code grant, and for the 2 hour limit.

Client ID: the public `VITE_YNAB_CLIENT_ID` build variable. Never add a Client Secret.

Deploy: `.github/workflows/pages.yml` builds on push to `main` and publishes to GitHub Pages. Set the repository variable `YNAB_CLIENT_ID` and enable Pages with source "GitHub Actions".

## Notes

- Components in `src/components/ui/` were written by hand in shadcn's structure. They are not CLI output.
