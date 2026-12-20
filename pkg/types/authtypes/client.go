package authtypes

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
)

var (
	ErrCodeAuthClientInvalidInput  = errors.MustNewCode("auth_client_invalid_input")
	ErrCodeAuthClientNotFound      = errors.MustNewCode("auth_client_not_found")
	ErrCodeAuthClientAlreadyExists = errors.MustNewCode("auth_client_already_exists")
	ErrCodeAuthClientUnsupported   = errors.MustNewCode("auth_client_unsupported")
	ErrCodeAuthClientInternal      = errors.MustNewCode("auth_client_internal")
)

var (
	authClientNameRegex         = regexp.MustCompile("^[a-z]([a-z-]{0,48}[a-z])?$")
	authClientManagedNamePrefix = "signoz"
)

var (
	AuthClientTypeManaged = AuthClientType{valuer.NewString("managed")}
	AuthClientTypeCustom  = AuthClientType{valuer.NewString("custom")}
)

var (
	AuthClientGrantTypeAuthorizationCode = AuthClientGrantType{valuer.NewString("authorization_code")}
	AuthClientGrantTypeRefreshToken      = AuthClientGrantType{valuer.NewString("refresh_token")}
)

type AuthClientType struct{ valuer.String }

func (AuthClientType) Enum() []any {
	return []any{AuthClientTypeManaged, AuthClientTypeCustom}
}

type AuthClientGrantType struct{ valuer.String }

func (AuthClientGrantType) Enum() []any {
	return []any{AuthClientGrantTypeAuthorizationCode, AuthClientGrantTypeRefreshToken}
}

type AuthClient struct {
	bun.BaseModel `bun:"table:auth_client"`

	types.Identifiable
	types.TimeAuditable
	Name            string                `bun:"name" json:"name"`
	DisplayName     string                `bun:"display_name" json:"displayName"`
	Type            AuthClientType        `bun:"type" json:"type"`
	ClientID        string                `bun:"client_id" json:"clientId"`
	RedirectURIs    []string              `bun:"redirect_uris" json:"redirectUris"`
	GrantTypes      []AuthClientGrantType `bun:"grant_types" json:"grantTypes"`
	ConsentRequired bool                  `bun:"consent_required" json:"consentRequired" required:"true"`
	Enabled         bool                  `bun:"enabled" json:"enabled" required:"true"`
	OrgID           valuer.UUID           `bun:"org_id" json:"orgId"`
}

type GettableAuthClient = AuthClient

type PostableAuthClient struct {
	Name         string                `json:"name" required:"true"`
	DisplayName  string                `json:"displayName" required:"true"`
	RedirectURIs []string              `json:"redirectUris" required:"true"`
	GrantTypes   []AuthClientGrantType `json:"grantTypes" required:"true"`
	Enabled      *bool                 `json:"enabled"`
}

type UpdatableAuthClient struct {
	DisplayName  *string                `json:"displayName"`
	RedirectURIs *[]string              `json:"redirectUris"`
	GrantTypes   *[]AuthClientGrantType `json:"grantTypes"`
	Enabled      *bool                  `json:"enabled"`
}

func NewManagedAuthClient(name, displayName string, redirectURIs []string, grantTypes []AuthClientGrantType, domain string, consentRequired bool, orgID valuer.UUID) (*AuthClient, error) {
	if !strings.HasPrefix(name, authClientManagedNamePrefix) {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "managed auth client name must start with %q", authClientManagedNamePrefix)
	}

	return newAuthClient(name, displayName, AuthClientTypeManaged, name+"."+domain, redirectURIs, grantTypes, consentRequired, false, orgID)
}

func NewCustomAuthClient(orgID valuer.UUID, postable *PostableAuthClient, domain string) (*AuthClient, error) {
	if postable == nil {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "input is nil")
	}

	if strings.HasPrefix(postable.Name, authClientManagedNamePrefix) {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "auth client name cannot start with %q as it is reserved for SigNoz managed auth clients", authClientManagedNamePrefix)
	}

	random := make([]byte, 8)
	if _, err := rand.Read(random); err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeAuthClientInternal, "failed to generate auth client id")
	}

	clientID := strings.ReplaceAll(orgID.String(), "-", "") + "-" + postable.Name + "-" + hex.EncodeToString(random) + "." + domain
	enabled := postable.Enabled == nil || *postable.Enabled

	return newAuthClient(postable.Name, postable.DisplayName, AuthClientTypeCustom, clientID, postable.RedirectURIs, postable.GrantTypes, true, enabled, orgID)
}

func (client *AuthClient) ErrIfManaged() error {
	if client.Type == AuthClientTypeManaged {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "managed auth client %q cannot be modified", client.Name)
	}

	return nil
}

func (client *AuthClient) Update(updatable *UpdatableAuthClient) error {
	if updatable == nil {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "input is nil")
	}

	if updatable.DisplayName != nil || updatable.RedirectURIs != nil || updatable.GrantTypes != nil {
		if err := client.ErrIfManaged(); err != nil {
			return err
		}
	}

	if updatable.DisplayName != nil && strings.TrimSpace(*updatable.DisplayName) == "" {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "displayName is required")
	}

	if updatable.GrantTypes != nil {
		if err := validateGrantTypes(*updatable.GrantTypes); err != nil {
			return err
		}
	}

	if updatable.DisplayName != nil {
		client.DisplayName = *updatable.DisplayName
	}

	if updatable.RedirectURIs != nil {
		client.RedirectURIs = slices.Clone(*updatable.RedirectURIs)
	}

	if updatable.GrantTypes != nil {
		client.GrantTypes = slices.Clone(*updatable.GrantTypes)
	}

	if updatable.Enabled != nil {
		client.Enabled = *updatable.Enabled
	}

	client.UpdatedAt = time.Now()

	return nil
}

type AuthClientStore interface {
	Create(context.Context, *AuthClient) error
	Get(context.Context, valuer.UUID, valuer.UUID) (*AuthClient, error)
	GetByOrgIDAndName(context.Context, valuer.UUID, string) (*AuthClient, error)
	GetByOrgIDAndClientID(context.Context, valuer.UUID, string) (*AuthClient, error)
	List(context.Context, valuer.UUID, *ListAuthClientsParams) ([]*AuthClient, int64, error)
	ListByOrgID(context.Context, valuer.UUID) ([]*AuthClient, error)
	Update(context.Context, *AuthClient) error
	Delete(context.Context, valuer.UUID, valuer.UUID) error
}

func newAuthClient(name, displayName string, clientType AuthClientType, clientID string, redirectURIs []string, grantTypes []AuthClientGrantType, consentRequired bool, enabled bool, orgID valuer.UUID) (*AuthClient, error) {
	if !authClientNameRegex.MatchString(name) {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name must contain only lowercase letters (a-z) and hyphens (-), start and end with a letter, and be at most 50 characters long")
	}

	if strings.TrimSpace(displayName) == "" {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "displayName is required")
	}

	if err := validateGrantTypes(grantTypes); err != nil {
		return nil, err
	}

	now := time.Now()

	return &AuthClient{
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

func validateGrantTypes(grantTypes []AuthClientGrantType) error {
	if len(grantTypes) == 0 {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "grantTypes must contain at least 1 grant type")
	}

	for _, grantType := range grantTypes {
		if !slices.Contains(AuthClientGrantType{}.Enum(), any(grantType)) {
			return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "grant type %q is unsupported", grantType.StringValue())
		}
	}

	return nil
}
