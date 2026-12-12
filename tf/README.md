# Patch Entra app (Terraform)

Provisions your own Entra app registration for Patch: PKCE public client, Microsoft Graph delegated permissions `Mail.Send`, `offline_access`, `User.Read`, a service principal and admin consent. No Azure subscription or billing resources are needed.

## Use

```sh
az login
cd tf
cp terraform.tfvars.example terraform.tfvars   # set redirect_uri to your Pages URL
terraform init
terraform apply
```

Take `client_id` from the output and enter it under **Custom Entra client ID** on the config page.

## Platforms

- **Web and mobile/desktop** (`redirect_uri`): the production path. The URI is registered on both platforms, matching the verified working registration (see `patch/OAUTH_SETUP.md`).
- **SPA** (`spa_redirect_uris`): optional extra URIs, default the Vite dev server `http://localhost:5173/patch/`. PKJS does not need this platform. Entra rejects the same URI on both platforms.
- `fallback_public_client_enabled = true` in `main.tf` sets "Allow public client flows". It is not a variable. No client secret is created.

## Notes

- A forked page needs `REDIRECT_URI` in `config-page/src/lib/oauth.ts` and `OAUTH_CONFIG.redirectUri` in `patch/src/pkjs/index.js` changed to match `redirect_uri`.
- Admin consent is granted by default (`grant_admin_consent`). Set it to `false` if the signed-in account lacks an admin role; users then consent at first sign-in.
- The `oauth_config_js` output prints a ready-to-paste `OAUTH_CONFIG` block.
- Single tenant: set `sign_in_audience = "AzureADMyOrg"` and use the tenant ID instead of `common` (`tenant` query param / PKJS `tenantId`).
