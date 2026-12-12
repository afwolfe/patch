# Patch config site

The hosted config and OAuth receiver page for the Pebble app is built from `../config-page/` (Vite, React) and published to GitHub Pages by `.github/workflows/pages.yml`. This folder holds the images and the supported-emoji list only.

## Publish

1. In GitHub repository settings, open Pages.
2. Set source to **GitHub Actions**.
3. Push to `main`. The workflow builds `config-page/` and deploys it.

Expected URL: https://afwolfe.github.io/patch/

## App Wiring

Set the same URL in these places:

- Azure Entra app Redirect URI (Web)
- `patch/src/pkjs/index.js` as `redirectUri` (and `CONFIG_PAGE_URL`)
- `REDIRECT_URI` in `config-page/src/lib/oauth.ts` and `base` in `config-page/vite.config.ts`

The hosted page receives OAuth callbacks, returns callback payload/settings to Pebble via `pebblejs://close#...`, and PKJS performs token redemption.

## Client Model

- Default: the shared Entra client ID `fd6f938f-3758-4752-9a2e-37842d63cce0`.
- Optional: paste your own Entra app client ID under **Advanced** on the config page. See `patch/OAUTH_SETUP.md`.
