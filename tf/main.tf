# Entra app for Patch. Mirrors the verified registration in patch/OAUTH_SETUP.md.
# Usage and outputs: tf/README.md. Redirect URI must match config-page/src/lib/oauth.ts.

data "azuread_client_config" "current" {}

data "azuread_application_published_app_ids" "well_known" {}

# Microsoft Graph service principal in this tenant, used to resolve scope names to IDs.
data "azuread_service_principal" "graph" {
  client_id = data.azuread_application_published_app_ids.well_known.result["MicrosoftGraph"]
}

resource "azuread_application" "patch" {
  display_name     = var.display_name
  sign_in_audience = var.sign_in_audience
  owners           = coalescelist(var.owners, [data.azuread_client_config.current.object_id])

  api {
    # Personal accounts require v2 tokens.
    requested_access_token_version = 2
  }

  # Web platform: PKJS redeems the code and refreshes tokens (long-lived refresh tokens).
  web {
    redirect_uris = [var.redirect_uri]

    implicit_grant {
      access_token_issuance_enabled = false
      id_token_issuance_enabled     = false
    }
  }

  # Mobile/desktop (public client) platform. Mirrors the verified working registration.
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
