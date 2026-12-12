output "client_id" {
  description = "Paste into the config page's \"Custom Entra client ID\" field, or into OAUTH_CONFIG.clientId in patch/src/pkjs/index.js."
  value       = azuread_application.patch.client_id
}

output "tenant_id" {
  description = "Tenant of the registration."
  value       = data.azuread_client_config.current.tenant_id
}

output "redirect_uri" {
  description = "Registered Web redirect URI."
  value       = var.redirect_uri
}

output "scope" {
  description = "Scope string the app requests."
  value       = join(" ", [for s in var.graph_scopes : s == "offline_access" ? s : "https://graph.microsoft.com/${s}" if s != "User.Read"])
}

output "oauth_config_js" {
  description = "Snippet for OAUTH_CONFIG in patch/src/pkjs/index.js."
  value       = <<-EOT
    var OAUTH_CONFIG = {
      clientId: "${azuread_application.patch.client_id}",
      tenantId: "common",
      redirectUri: "${var.redirect_uri}",
      scope: "${join(" ", [for s in var.graph_scopes : s == "offline_access" ? s : "https://graph.microsoft.com/${s}" if s != "User.Read"])}",
      responseType: "code",
      responseMode: "query",
    };
    EOT
}
