# Config page

Hosted settings page for Patch. The phone opens it with `Pebble.openURL` (`patch/src/pkjs/index.js`, `buildConfigPageUrl`), the user edits contacts, canned messages and toggles, and Save returns the result to the phone by navigating to `pebblejs://close#<JSON>`. PKJS redeems the OAuth code.

Vite, React 19, Tailwind v4, Radix and `@dnd-kit/sortable`. Static output on GitHub Pages: no server, no secret.

## Run

```sh
npm ci
npm run dev                  # http://localhost:5173/patch/
npm test                     # normalizers, payload, PKCE and callback parsing (node:test)
npm run lint
npm run build                # dist/, served under /patch/
```

- Initial values come from the query as PKJS sends them: `settings=<JSON>`, `client_id`, `tenant`, `scope`, `auth_state` (1 = signed in). Try `?auth_state=1&settings=%7B%22contacts%22%3A%5B%7B%22name%22%3A%22Eric%22%2C%22phone%22%3A%222178675309%22%7D%5D%7D`.
- The style sheet is at `#/kit` in the dev server only. `?theme=light|dark` overrides the theme there. Production follows `prefers-color-scheme`.
- Tokens: `src/theme.css`, sources in `docs/design-tokens.md`.

## Sign-in

Authorization code + PKCE (S256) against `login.microsoftonline.com`. The redirect URI is `https://afwolfe.github.io/patch/`, the page itself (`REDIRECT_URI` in `src/lib/oauth.ts`, `base` in `vite.config.ts`). On return the page stores `graphAuth` (code, verifier, state) in its draft and the user presses Save to hand it to PKJS. The verifier, state and unsaved edits live in `sessionStorage` for the round trip.

Deploy: `.github/workflows/pages.yml` builds on push to `main` and publishes to GitHub Pages. Enable Pages with source "GitHub Actions".

## Notes

- Components in `src/components/ui/` were written by hand in shadcn's structure. They are not CLI output.
