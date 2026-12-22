package signozapiserver

import "github.com/SigNoz/signoz/pkg/http/handler"

func createAuthClientExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "web_app",
			Summary:     "Web app with refresh tokens",
			Description: "A web app that signs users in with the authorization code grant and keeps them signed in with refresh tokens.",
			Value: map[string]any{
				"name":         "internal-portal",
				"displayName":  "Internal portal",
				"redirectUris": []any{"https://portal.example.com/oauth/callback"},
				"grantTypes":   []any{"authorization_code", "refresh_token"},
			},
		},
		{
			Name:        "cli_disabled",
			Summary:     "Local CLI, created disabled",
			Description: "A CLI that receives the authorization code on a loopback redirect. It is created disabled, to be enabled later with an update.",
			Value: map[string]any{
				"name":         "deploy-cli",
				"displayName":  "Deploy CLI",
				"redirectUris": []any{"http://127.0.0.1:8085/callback"},
				"grantTypes":   []any{"authorization_code"},
				"enabled":      false,
			},
		},
	}
}

func updateAuthClientExamples() []handler.OpenAPIExample {
	return []handler.OpenAPIExample{
		{
			Name:        "disable",
			Summary:     "Disable an auth client",
			Description: "Sends only `enabled`; every other field keeps its current value.",
			Value: map[string]any{
				"enabled": false,
			},
		},
		{
			Name:        "replace_redirect_uris",
			Summary:     "Rename and replace redirect URIs",
			Description: "Changes the display name and replaces the whole redirect URI list; the grant types are unchanged.",
			Value: map[string]any{
				"displayName":  "Internal portal (production)",
				"redirectUris": []any{"https://portal.example.com/oauth/callback", "https://portal-eu.example.com/oauth/callback"},
			},
		},
	}
}
