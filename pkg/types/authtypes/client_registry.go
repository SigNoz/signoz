package authtypes

import "github.com/SigNoz/signoz/pkg/valuer"

// ManagedAuthClients are created for every new org. An entry added later also needs a migration for
// existing orgs. RedirectURIs are templates over AuthClientTemplateData.
var ManagedAuthClients = []ManagedAuthClient{
	{
		Name:            "signoz-mcp",
		DisplayName:     "SigNoz MCP",
		RedirectURIs:    []string{"{{.MCPURL}}/oauth/callback"},
		GrantTypes:      []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken},
		ConsentRequired: true,
	},
}

type ManagedAuthClient struct {
	Name            string
	DisplayName     string
	RedirectURIs    []string
	GrantTypes      []AuthClientGrantType
	ConsentRequired bool
}

func NewManagedAuthClients(domain string, orgID valuer.UUID) ([]*StorableAuthClient, error) {
	clients := make([]*StorableAuthClient, len(ManagedAuthClients))

	for index, managed := range ManagedAuthClients {
		client, err := NewManagedAuthClient(managed.Name, managed.DisplayName, managed.RedirectURIs, managed.GrantTypes, domain, managed.ConsentRequired, orgID)
		if err != nil {
			return nil, err
		}

		clients[index] = client
	}

	return clients, nil
}
