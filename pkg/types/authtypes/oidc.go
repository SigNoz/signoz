package authtypes

import (
	"encoding/json"
	"encoding/json/jsontext"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/jsonschema"
)

type OIDCConfig struct {
	// It is the URL identifier for the service. For example: "https://accounts.google.com" or "https://login.salesforce.com".
	Issuer string `json:"issuer" required:"true"`

	// Some offspec providers like Azure, Oracle IDCS have oidc discovery url different from issuer url which causes issuerValidation to fail
	// This provides a way to override the Issuer url from the .well-known/openid-configuration issuer
	// from the .well-known/openid-configuration issuer
	IssuerAlias string `json:"issuerAlias"`

	// It is the application's ID.
	ClientID string `json:"clientId" required:"true"`

	// It is the application's secret.
	ClientSecret string `json:"clientSecret" required:"true" format:"password"`

	// Mapping of claims to the corresponding fields in the token.
	ClaimMapping AttributeMapping `json:"claimMapping"`

	// Whether to skip email verification. Defaults to "false"
	InsecureSkipEmailVerified bool `json:"insecureSkipEmailVerified"`

	// Uses the userinfo endpoint to get additional claims for the token. This is especially useful where upstreams return "thin" id tokens
	GetUserInfo bool `json:"getUserInfo"`
}

func (config *OIDCConfig) UnmarshalJSONFrom(decoder *jsontext.Decoder) error {
	type Alias OIDCConfig

	var temp Alias
	if err := jsonschema.UnmarshalFrom(decoder, &temp); err != nil {
		return err
	}

	if temp.Issuer == "" {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "issuer is required")
	}

	if temp.ClientID == "" {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "clientId is required")
	}

	if temp.ClientSecret == "" {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "clientSecret is required")
	}

	if temp.ClaimMapping == (AttributeMapping{}) {
		if err := json.Unmarshal([]byte("{}"), &temp.ClaimMapping); err != nil {
			return err
		}
	}

	*config = OIDCConfig(temp)
	return nil
}
