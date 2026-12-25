package authtypes

import (
	"time"

	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type ManagedAuthClient struct {
	Name            string
	DisplayName     string
	RedirectURIs    []string
	GrantTypes      []AuthClientGrantType
	ConsentRequired bool
}

// ManagedAuthClients are created for every new org. An entry added later also needs a migration for
// existing orgs. RedirectURIs are templates over AuthClientTemplateData.
var ManagedAuthClients = []ManagedAuthClient{
	{
		Name:            "signoz-mcp",
		DisplayName:     "SigNoz MCP",
		RedirectURIs:    []string{"{{.MCPBaseURL}}/oauth/callback"},
		GrantTypes:      []AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken},
		ConsentRequired: true,
	},
}

func NewManagedAuthClients(domain string, orgID valuer.UUID) []*StorableAuthClient {
	now := time.Now()

	clients := make([]*StorableAuthClient, len(ManagedAuthClients))
	for index, managed := range ManagedAuthClients {
		clients[index] = &StorableAuthClient{
			AuthClient: AuthClient{
				Identifiable:    types.Identifiable{ID: valuer.GenerateUUID()},
				TimeAuditable:   types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
				Name:            managed.Name,
				DisplayName:     managed.DisplayName,
				Type:            AuthClientTypeManaged,
				ClientID:        managed.Name + "." + domain,
				GrantTypes:      managed.GrantTypes,
				ConsentRequired: managed.ConsentRequired,
				Enabled:         true,
				OrgID:           orgID,
			},
			RedirectURIs: managed.RedirectURIs,
		}
	}

	return clients
}
