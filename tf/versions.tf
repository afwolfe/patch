terraform {
  required_version = ">= 1.5"

  required_providers {
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.0"
    }
  }
}

# Authenticates through the Azure CLI by default (`az login`) or the usual ARM_* / AZURE_* env vars.
provider "azuread" {
  tenant_id = var.tenant_id
}
