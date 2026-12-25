package authtypes

import (
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
)

// StorableAuthClient holds templates in RedirectURIs for managed auth clients, and plain URIs for custom ones.
type StorableAuthClient struct {
	bun.BaseModel `bun:"table:auth_client,alias:auth_client"`

	types.Identifiable
	types.TimeAuditable
	Name            string                `bun:"name"`
	DisplayName     string                `bun:"display_name"`
	Type            AuthClientType        `bun:"type"`
	ClientID        string                `bun:"client_id"`
	RedirectURIs    []string              `bun:"redirect_uris"`
	GrantTypes      []AuthClientGrantType `bun:"grant_types"`
	ConsentRequired bool                  `bun:"consent_required"`
	Enabled         bool                  `bun:"enabled"`
	OrgID           valuer.UUID           `bun:"org_id"`
}

func NewManagedAuthClient(name, displayName string, redirectURITemplates []string, grantTypes []AuthClientGrantType, domain string, consentRequired bool, enabled bool, orgID valuer.UUID) (*StorableAuthClient, error) {
	if !strings.HasPrefix(name, authClientManagedNamePrefix) {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "managed auth client name must start with %q", authClientManagedNamePrefix)
	}

	for _, redirectURITemplate := range redirectURITemplates {
		if _, err := newAuthClientRedirectURITemplate(redirectURITemplate); err != nil {
			return nil, err
		}
	}

	return newStorableAuthClient(name, displayName, AuthClientTypeManaged, name+"."+domain, redirectURITemplates, grantTypes, consentRequired, enabled, orgID)
}

func NewMCPAuthClient(domain string, orgID valuer.UUID) (*StorableAuthClient, error) {
	return NewManagedAuthClient(
		"signoz-mcp",
		"SigNoz MCP",
		[]string{"{{.MCPBaseURL}}/oauth/callback"},
		[]AuthClientGrantType{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken},
		domain,
		true,
		true,
		orgID,
	)
}

// NewStorableAuthClientFromAuthClient rejects managed auth clients, whose templates are lost once resolved.
func NewStorableAuthClientFromAuthClient(client *AuthClient) (*StorableAuthClient, error) {
	if err := client.ErrIfManaged(); err != nil {
		return nil, err
	}

	redirectURIs := make([]string, len(client.RedirectURIs))
	for index, redirectURI := range client.RedirectURIs {
		redirectURIs[index] = redirectURI.String()
	}

	return &StorableAuthClient{
		Identifiable:    client.Identifiable,
		TimeAuditable:   client.TimeAuditable,
		Name:            client.Name,
		DisplayName:     client.DisplayName,
		Type:            client.Type,
		ClientID:        client.ClientID,
		RedirectURIs:    redirectURIs,
		GrantTypes:      client.GrantTypes,
		ConsentRequired: client.ConsentRequired,
		Enabled:         client.Enabled,
		OrgID:           client.OrgID,
	}, nil
}

// NewAuthClientFromStorableAuthClient drops the redirect URIs of a managed auth client that do not
// resolve to a valid URI, for example when their variable is not configured.
func NewAuthClientFromStorableAuthClient(storable *StorableAuthClient, variables AuthClientURLVariables) (*AuthClient, error) {
	redirectURIs := make([]AuthClientRedirectURI, 0, len(storable.RedirectURIs))
	for _, text := range storable.RedirectURIs {
		if storable.Type == AuthClientTypeManaged {
			if redirectURI, err := NewAuthClientRedirectURIFromTemplate(text, variables); err == nil {
				redirectURIs = append(redirectURIs, redirectURI)
			}
			continue
		}

		redirectURI, err := NewAuthClientRedirectURI(text)
		if err != nil {
			return nil, err
		}

		redirectURIs = append(redirectURIs, redirectURI)
	}

	return newAuthClientFromStorable(storable, redirectURIs), nil
}

func NewAuthClientsFromStorableAuthClients(storables []*StorableAuthClient, variables AuthClientURLVariables) ([]*AuthClient, error) {
	clients := make([]*AuthClient, len(storables))
	for index, storable := range storables {
		client, err := NewAuthClientFromStorableAuthClient(storable, variables)
		if err != nil {
			return nil, err
		}

		clients[index] = client
	}

	return clients, nil
}

func newStorableAuthClient(name, displayName string, clientType AuthClientType, clientID string, redirectURIs []string, grantTypes []AuthClientGrantType, consentRequired bool, enabled bool, orgID valuer.UUID) (*StorableAuthClient, error) {
	if !authClientNameRegex.MatchString(name) {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name must contain only lowercase letters (a-z) and hyphens (-), start and end with a letter, and be at most 50 characters long")
	}

	if strings.TrimSpace(displayName) == "" {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "displayName is required")
	}

	grantTypes, err := NewAuthClientGrantTypes(grantTypes)
	if err != nil {
		return nil, err
	}

	now := time.Now()

	return &StorableAuthClient{
		Identifiable: types.Identifiable{
			ID: valuer.GenerateUUID(),
		},
		TimeAuditable: types.TimeAuditable{
			CreatedAt: now,
			UpdatedAt: now,
		},
		Name:            name,
		DisplayName:     displayName,
		Type:            clientType,
		ClientID:        clientID,
		RedirectURIs:    redirectURIs,
		GrantTypes:      grantTypes,
		ConsentRequired: consentRequired,
		Enabled:         enabled,
		OrgID:           orgID,
	}, nil
}

func newAuthClientFromStorable(storable *StorableAuthClient, redirectURIs []AuthClientRedirectURI) *AuthClient {
	return &AuthClient{
		Identifiable:    storable.Identifiable,
		TimeAuditable:   storable.TimeAuditable,
		Name:            storable.Name,
		DisplayName:     storable.DisplayName,
		Type:            storable.Type,
		ClientID:        storable.ClientID,
		RedirectURIs:    redirectURIs,
		GrantTypes:      storable.GrantTypes,
		ConsentRequired: storable.ConsentRequired,
		Enabled:         storable.Enabled,
		OrgID:           storable.OrgID,
	}
}
