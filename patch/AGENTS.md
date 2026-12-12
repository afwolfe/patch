# AGENTS.md

Patch is a Pebble watch app (C) with a PebbleKit JS companion. The watch records a voice message and the companion sends it as an email through Microsoft Graph. An iOS Shortcut monitors that email and sends the SMS.

Run all commands from this directory (`patch/`). The git root is one level up and also holds `../config-page/`, `../docs/`, `../tf/`, and `../.github/`.

## Layout

- `src/c/main.c`: watch UI, dictation, AppMessage handlers.
- `src/pkjs/index.js`: companion. Settings, OAuth token handling, Graph `sendMail`. Single file, ES5.
- `types/pebble.d.ts`: ambient types for the companion.
- `package.json` `pebble` block: UUID, target platforms, permissions, message keys, resources. `wscript` is the SDK build entry.
- `resources/`: images and PDC referenced from `pebble.resources`.
- `build/`: generated. Never edit.
- `OAUTH_SETUP.md`: self-host Entra setup and troubleshooting. Read it before touching OAuth.
- `../config-page/`: hosted settings and OAuth receiver (Vite, React). Separate `package.json`.

## Commands

- Root checks: `npm run check` (lint, typecheck, Prettier, clang-format). Run before committing. CI does not run these.
- Fix formatting: `npm run format`.
- Build the watch app: Pebble SDK build from this directory.
- Config page, from `../config-page/`: `npm ci`, then `npm run lint`, `npm test`, `npm run build`. CI runs these on push and pull request.

## Contracts To Keep In Sync

Change these as a set. A mismatch fails silently on the watch, the phone, or the iOS Shortcut.

- **AppMessage keys.** Defined in three places with matching indices: `KEY_*` in `src/c/main.c`, `var KEY_*` in `src/pkjs/index.js`, and `pebble.messageKeys` in `package.json`. Adding a key means editing all three.
- **Email payload.** `sendEmailWithToken` in `src/pkjs/index.js` sets subject `NEW TEXT MESSAGE` and a JSON body `{message, recipient, name}`. The iOS Shortcut parses this exact shape. Changing the subject or keys breaks the Shortcut.
- **OAuth redirect.** The Pages URL must match in four places: `OAUTH_CONFIG.redirectUri` and `CONFIG_PAGE_URL` in `src/pkjs/index.js`, `REDIRECT_URI` in `../config-page/src/lib/oauth.ts`, `base` in `../config-page/vite.config.ts`, and `redirect_uri` in `../tf/variables.tf`. The Entra app registration must match too. Trailing slash included.
- **Phone permissions.** `usesPermissions` in `package.json` lists the domains the companion may reach: `login.microsoftonline.com`, `graph.microsoft.com`, and the Pages host. Add a domain here before the companion calls it.

## Constraints

- **PKJS is ES5.** ESLint sets `ecmaVersion: 5` for `src/pkjs/`. Use `var`, `function`, and string concatenation. Omit `'use strict'`.
- **Lint rules.** ESLint requires JSDoc on exported functions, caps complexity at 12 and nesting at 4, and forbids shadowed names. Run `npm run lint` with zero warnings.
- **Targets.** Build for `basalt`, `chalk`, `diorite`, `emery`. Guard platform differences with `PBL_COLOR` or `PBL_TOUCH`.
- **Secrets and content.** Never log access tokens, refresh tokens, authorization codes, PKCE verifiers, or message text. Log metadata only. Existing logs say "content redacted" for this reason.
- **Payloads.** Keep AppMessage payloads compact. Validate inbound data in both C and PKJS.
- **Formatting scope.** Prettier ignores `*.md` (`.prettierignore`), so Markdown is not checked. C uses clang-format with a 100-column limit.

## Pebble SDK Reference

For Pebble C APIs, PebbleKit JS, AppMessage, or resource questions, follow `../.github/skills/pebble-agentic-development/SKILL.md`. It indexes the official docs at `https://developer.repebble.com/llms.txt`.
