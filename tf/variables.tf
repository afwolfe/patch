variable "tenant_id" {
  description = "Entra tenant that hosts the app registration. Null uses the tenant of the signed-in CLI session."
  type        = string
  default     = null
}

variable "display_name" {
  description = "Display name of the app registration."
  type        = string
  default     = "Patch (Pebble)"
}

variable "sign_in_audience" {
  description = "Who can sign in. The default matches the shared app and the `common` tenant used by the app (work, school and personal accounts). Use AzureADMyOrg for a single-tenant app and then set tenantId in the PKJS OAUTH_CONFIG to that tenant."
  type        = string
  default     = "AzureADandPersonalMicrosoftAccount"

  validation {
    condition     = contains(["AzureADMyOrg", "AzureADMultipleOrgs", "AzureADandPersonalMicrosoftAccount", "PersonalMicrosoftAccount"], var.sign_in_audience)
    error_message = "Must be AzureADMyOrg, AzureADMultipleOrgs, AzureADandPersonalMicrosoftAccount or PersonalMicrosoftAccount."
  }
}

variable "redirect_uri" {
  description = "Hosted config page URL. Must equal REDIRECT_URI in config-page/src/lib/oauth.ts and OAUTH_CONFIG.redirectUri in patch/src/pkjs/index.js (exact match, trailing slash included). Register it on the public client platform only. Registering it under Web requires a client secret. See ../patch/OAUTH_SETUP.md."
  type        = string
  default     = "https://afwolfe.github.io/patch/"

  validation {
    condition     = startswith(var.redirect_uri, "https://")
    error_message = "redirect_uri must use HTTPS."
  }

  validation {
    condition     = endswith(var.redirect_uri, "/")
    error_message = "redirect_uri must end with a trailing slash."
  }
}

variable "spa_redirect_uris" {
  description = "Extra redirect URIs registered on the SPA platform, for browser-side code redemption (for example the Vite dev server). Must not duplicate redirect_uri."
  type        = list(string)
  default     = ["http://localhost:5173/patch/"]

  validation {
    condition     = !contains(var.spa_redirect_uris, var.redirect_uri)
    error_message = "spa_redirect_uris must not contain redirect_uri; Entra rejects the same URI on two platforms."
  }
}

variable "graph_scopes" {
  description = "Delegated Microsoft Graph permissions. Must cover the scope string in the app: Mail.Send and offline_access."
  type        = list(string)
  default     = ["Mail.Send", "offline_access", "User.Read"]
}

variable "owners" {
  description = "Object IDs of app owners. Null makes the current caller the owner."
  type        = list(string)
  default     = null
}

variable "grant_admin_consent" {
  description = "Grant tenant-wide admin consent for graph_scopes. Needs an admin role (for example Privileged Role Administrator). Set false to let users consent at first sign-in."
  type        = bool
  default     = true
}
