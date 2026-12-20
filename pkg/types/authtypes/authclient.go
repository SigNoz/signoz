package authtypes

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/url"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
	"k8s.io/apimachinery/pkg/util/validation"
)

const (
	AuthClientGrantTypeAuthorizationCode = "authorization_code"
	AuthClientGrantTypeRefreshToken      = "refresh_token"

	authClientRedirectURIsMin      = 1
	authClientRedirectURIsMax      = 10
	authClientRedirectURIMaxLength = 2048
)

var (
	ErrCodeAuthClientInvalidInput = errors.MustNewCode("auth_client_invalid_input")
	ErrCodeAuthClientNotFound     = errors.MustNewCode("auth_client_not_found")
	ErrCodeAuthClientUnsupported  = errors.MustNewCode("auth_client_unsupported")
	ErrCodeAuthClientInternal     = errors.MustNewCode("auth_client_internal")

	AuthClientTypeManaged = AuthClientType{valuer.NewString("managed")}
	AuthClientTypeCustom  = AuthClientType{valuer.NewString("custom")}

	authClientManagedNames = map[string]struct{}{
		"mcp": {},
		"cli": {},
		"web": {},
	}
)

type AuthClientType struct{ valuer.String }

type AuthClient struct {
	bun.BaseModel `bun:"table:auth_client"`

	types.Identifiable
	types.TimeAuditable
	Type            AuthClientType `bun:"type,type:text,notnull" json:"type"`
	Name            string         `bun:"name,type:text,notnull" json:"name"`
	DisplayName     string         `bun:"display_name,type:text,notnull" json:"displayName"`
	ClientID        string         `bun:"client_id,type:text,notnull" json:"clientId"`
	RedirectURIs    []string       `bun:"redirect_uris,type:text,notnull" json:"redirectUris"`
	GrantTypes      []string       `bun:"grant_types,type:text,notnull" json:"grantTypes"`
	ConsentRequired *bool          `bun:"consent_required,type:boolean,notnull" json:"consentRequired"`
	Enabled         *bool          `bun:"enabled,type:boolean,notnull" json:"enabled"`
	OrgID           valuer.UUID    `bun:"org_id,type:text,notnull" json:"orgId"`
}

type GettableAuthClient struct {
	types.Identifiable
	types.TimeAuditable
	Type            AuthClientType `json:"type"`
	Name            string         `json:"name"`
	DisplayName     string         `json:"displayName"`
	ClientID        string         `json:"clientId"`
	RedirectURIs    []string       `json:"redirectUris"`
	GrantTypes      []string       `json:"grantTypes"`
	ConsentRequired *bool          `json:"consentRequired"`
	Enabled         *bool          `json:"enabled"`
	OrgID           valuer.UUID    `json:"orgId"`
}

type PostableAuthClient struct {
	Name         string   `json:"name" required:"true"`
	DisplayName  string   `json:"displayName" required:"true"`
	RedirectURIs []string `json:"redirectUris" required:"true"`
	GrantTypes   []string `json:"grantTypes" required:"true"`
}

type UpdatableAuthClient struct {
	DisplayName  *string   `json:"displayName"`
	RedirectURIs *[]string `json:"redirectUris"`
	GrantTypes   *[]string `json:"grantTypes"`
	Enabled      *bool     `json:"enabled"`
}

func (AuthClientType) Enum() []any {
	return []any{AuthClientTypeManaged, AuthClientTypeCustom}
}

func NewGettableAuthClient(client *AuthClient) *GettableAuthClient {
	return &GettableAuthClient{
		Identifiable:    client.Identifiable,
		TimeAuditable:   client.TimeAuditable,
		Type:            client.Type,
		Name:            client.Name,
		DisplayName:     client.DisplayName,
		ClientID:        client.ClientID,
		RedirectURIs:    client.RedirectURIs,
		GrantTypes:      client.GrantTypes,
		ConsentRequired: client.ConsentRequired,
		Enabled:         client.Enabled,
		OrgID:           client.OrgID,
	}
}

func NewManagedAuthClient(orgID valuer.UUID, name, displayName string, redirectURIs, grantTypes []string, domain string) (*AuthClient, error) {
	if errs := validation.IsDNS1123Label(name); len(errs) > 0 {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name %q is invalid: %s", name, strings.Join(errs, "; "))
	}
	if _, ok := authClientManagedNames[name]; !ok {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name %q is not a managed auth client name", name)
	}
	if err := validateAuthClientFields(displayName, redirectURIs, grantTypes, domain); err != nil {
		return nil, err
	}

	return newAuthClient(orgID, AuthClientTypeManaged, name, displayName, name+"."+domain, redirectURIs, grantTypes), nil
}

func NewCustomAuthClient(orgID valuer.UUID, postable *PostableAuthClient, domain string) (*AuthClient, error) {
	if postable == nil {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "request is required")
	}
	if errs := validation.IsDNS1123Label(postable.Name); len(errs) > 0 {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name %q is invalid: %s", postable.Name, strings.Join(errs, "; "))
	}
	if _, ok := authClientManagedNames[postable.Name]; ok {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "name %q is reserved for managed auth clients", postable.Name)
	}
	if err := validateAuthClientFields(postable.DisplayName, postable.RedirectURIs, postable.GrantTypes, domain); err != nil {
		return nil, err
	}

	random := make([]byte, 8)
	if _, err := rand.Read(random); err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, ErrCodeAuthClientInternal, "failed to generate auth client id")
	}
	clientID := strings.ReplaceAll(orgID.String(), "-", "") + "-" + postable.Name + "-" + hex.EncodeToString(random) + "." + domain

	return newAuthClient(orgID, AuthClientTypeCustom, postable.Name, postable.DisplayName, clientID, postable.RedirectURIs, postable.GrantTypes), nil
}

func (client *AuthClient) ErrIfManaged() error {
	if client.Type == AuthClientTypeManaged {
		return errors.Newf(errors.TypeUnsupported, ErrCodeAuthClientUnsupported, "managed auth client %q cannot be modified", client.Name)
	}
	return nil
}

func (client *PostableAuthClient) UnmarshalJSON(data []byte) error {
	type Alias PostableAuthClient

	var temp Alias
	if err := json.Unmarshal(data, &temp); err != nil {
		return err
	}

	parsed := PostableAuthClient(temp)
	if err := parsed.ValidateRedirectURIs(); err != nil {
		return err
	}

	*client = parsed
	return nil
}

func (client *PostableAuthClient) ValidateRedirectURIs() error {
	return validateRedirectURIs(client.RedirectURIs)
}

func (client *UpdatableAuthClient) UnmarshalJSON(data []byte) error {
	type Alias UpdatableAuthClient

	var temp Alias
	if err := json.Unmarshal(data, &temp); err != nil {
		return err
	}

	parsed := UpdatableAuthClient(temp)
	if err := parsed.ValidateRedirectURIs(); err != nil {
		return err
	}

	*client = parsed
	return nil
}

func (client *UpdatableAuthClient) ValidateRedirectURIs() error {
	if client.RedirectURIs == nil {
		return nil
	}
	return validateRedirectURIs(*client.RedirectURIs)
}

func newAuthClient(orgID valuer.UUID, clientType AuthClientType, name, displayName, clientID string, redirectURIs, grantTypes []string) *AuthClient {
	now := time.Now()
	consentRequired := true
	enabled := false

	return &AuthClient{
		Identifiable: types.Identifiable{
			ID: valuer.GenerateUUID(),
		},
		TimeAuditable: types.TimeAuditable{
			CreatedAt: now,
			UpdatedAt: now,
		},
		Type:            clientType,
		Name:            name,
		DisplayName:     displayName,
		ClientID:        clientID,
		RedirectURIs:    redirectURIs,
		GrantTypes:      grantTypes,
		ConsentRequired: &consentRequired,
		Enabled:         &enabled,
		OrgID:           orgID,
	}
}

func validateAuthClientFields(displayName string, redirectURIs, grantTypes []string, domain string) error {
	if strings.TrimSpace(displayName) == "" {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "displayName is required")
	}
	if len(grantTypes) == 0 {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "grantTypes must contain at least 1 grant type")
	}
	for _, grantType := range grantTypes {
		if grantType != AuthClientGrantTypeAuthorizationCode && grantType != AuthClientGrantTypeRefreshToken {
			return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "grant type %q is unsupported", grantType)
		}
	}
	if errs := validation.IsDNS1123Subdomain(domain); len(errs) > 0 {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "domain %q is invalid: %s", domain, strings.Join(errs, "; "))
	}
	return validateRedirectURIs(redirectURIs)
}

func validateRedirectURIs(redirectURIs []string) error {
	if len(redirectURIs) < authClientRedirectURIsMin {
		return errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirectUris must contain at least 1 URI")
	}
	if len(redirectURIs) > authClientRedirectURIsMax {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirectUris must contain at most %d URIs", authClientRedirectURIsMax)
	}

	seen := make(map[string]struct{}, len(redirectURIs))
	for _, redirectURI := range redirectURIs {
		if _, ok := seen[redirectURI]; ok {
			return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q is duplicated", redirectURI)
		}
		seen[redirectURI] = struct{}{}

		if err := validateRedirectURI(redirectURI); err != nil {
			return err
		}
	}

	return nil
}

func validateRedirectURI(redirectURI string) error {
	if len(redirectURI) > authClientRedirectURIMaxLength {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be at most %d characters", redirectURI, authClientRedirectURIMaxLength)
	}
	if strings.Contains(redirectURI, "*") {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain '*'", redirectURI)
	}

	parsed, err := url.Parse(redirectURI)
	if err != nil {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be an absolute URL: %s", redirectURI, err)
	}
	if !parsed.IsAbs() {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be an absolute URL", redirectURI)
	}
	if strings.Contains(redirectURI, "#") {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain a fragment", redirectURI)
	}
	if parsed.User != nil {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain user info", redirectURI)
	}
	if parsed.Host == "" {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be an absolute URL with a host", redirectURI)
	}

	if strings.EqualFold(parsed.Scheme, "https") {
		return nil
	}
	if strings.EqualFold(parsed.Scheme, "http") && (parsed.Hostname() == "127.0.0.1" || parsed.Hostname() == "::1") {
		return nil
	}

	return errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must use https, except http on 127.0.0.1 or [::1]", redirectURI)
}
