# Entra app for Patch. Mirrors the verified registration in patch/OAUTH_SETUP.md.
# Usage and outputs: tf/README.md. Redirect URI must match config-page/src/lib/oauth.ts.

data "azuread_client_config" "current" {}

locals {
  # User.Read stays in graph_scopes (registered and consented) but is left out of the scope
  # string: Patch only calls sendMail, so the requested token needs Mail.Send and
  # offline_access, nothing broader.
  scope = join(" ", [for s in var.graph_scopes : s == "offline_access" ? s : "https://graph.microsoft.com/${s}" if s != "User.Read"])

  # A single-tenant app cannot sign in through `common`, so use its own tenant.
  oauth_tenant_id = var.sign_in_audience == "AzureADMyOrg" ? coalesce(var.tenant_id, data.azuread_client_config.current.tenant_id) : "common"
}

data "azuread_application_published_app_ids" "well_known" {}

# Microsoft Graph service principal in this tenant, used to resolve scope names to IDs.
data "azuread_service_principal" "graph" {
  client_id = data.azuread_application_published_app_ids.well_known.result["MicrosoftGraph"]
}

resource "azuread_application" "patch" {
  display_name            = var.display_name
  prevent_duplicate_names = true
  sign_in_audience        = var.sign_in_audience
  owners                  = coalescelist(var.owners, [data.azuread_client_config.current.object_id])

  api {
    # Personal accounts require v2 tokens.
    requested_access_token_version = 2
  }

  # Mobile/desktop (public client) platform. Do NOT also register this URI under `web`:
  # Entra then treats the app as confidential and demands client_secret (AADSTS70002).
  public_client {
    redirect_uris = [var.redirect_uri]
  }

  # SPA platform: optional, for browser-side redemption during development. PKJS does not use it.
  dynamic "single_page_application" {
    for_each = length(var.spa_redirect_uris) > 0 ? [1] : []
    content {
      redirect_uris = var.spa_redirect_uris
    }
  }

  # "Allow public client flows": no client secret, PKCE only.
  fallback_public_client_enabled = true

  required_resource_access {
    resource_app_id = data.azuread_application_published_app_ids.well_known.result["MicrosoftGraph"]

    dynamic "resource_access" {
      for_each = toset(var.graph_scopes)
      content {
        id   = data.azuread_service_principal.graph.oauth2_permission_scope_ids[resource_access.value]
        type = "Scope"
      }
    }
  }
}

# Lets users consent and sign in against this app in the tenant.
resource "azuread_service_principal" "patch" {
  client_id = azuread_application.patch.client_id
  owners    = azuread_application.patch.owners
}

# Admin consent for the delegated scopes, so sign-in never prompts for consent.
resource "azuread_service_principal_delegated_permission_grant" "graph" {
  count = var.grant_admin_consent ? 1 : 0

  service_principal_object_id          = azuread_service_principal.patch.object_id
  resource_service_principal_object_id = data.azuread_service_principal.graph.object_id
  claim_values                         = var.graph_scopes
}
