package authtypes

import (
	"encoding"
	"encoding/json"
	"net/url"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/errors"
)

const (
	authClientRedirectURIsMax      = 10
	authClientRedirectURIMaxLength = 2048
)

var (
	_ json.Marshaler           = AuthClientRedirectURI{}
	_ json.Unmarshaler         = (*AuthClientRedirectURI)(nil)
	_ encoding.TextMarshaler   = AuthClientRedirectURI{}
	_ encoding.TextUnmarshaler = (*AuthClientRedirectURI)(nil)
)

// AuthClientRedirectURI keeps the URI exactly as given, since authorize compares it as a string.
type AuthClientRedirectURI struct {
	val string
}

func NewAuthClientRedirectURI(val string) (AuthClientRedirectURI, error) {
	if utf8.RuneCountInString(val) > authClientRedirectURIMaxLength {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be at most %d characters", val, authClientRedirectURIMaxLength)
	}

	if strings.Contains(val, authClientRedirectURITemplateDelimiter) {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain %q", val, authClientRedirectURITemplateDelimiter)
	}

	parsed, err := url.Parse(val)
	if err != nil {
		return AuthClientRedirectURI{}, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be an absolute URL", val)
	}

	if strings.Contains(parsed.String(), "*") {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain '*'", val)
	}

	if parsed.Fragment != "" {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain a fragment", val)
	}

	if parsed.User != nil {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must not contain user info", val)
	}

	if !parsed.IsAbs() || parsed.Hostname() == "" {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must be an absolute URL with a host", val)
	}

	redirectURI := AuthClientRedirectURI{val: val}
	if parsed.Scheme != "https" && !redirectURI.isLoopbackHTTP() {
		return AuthClientRedirectURI{}, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q must use https, except http on localhost, 127.0.0.1 or [::1]", val)
	}

	return redirectURI, nil
}

func MustNewAuthClientRedirectURI(val string) AuthClientRedirectURI {
	redirectURI, err := NewAuthClientRedirectURI(val)
	if err != nil {
		panic(err)
	}

	return redirectURI
}

func NewAuthClientRedirectURIs(redirectURIs []AuthClientRedirectURI) ([]AuthClientRedirectURI, error) {
	if len(redirectURIs) == 0 {
		return nil, errors.New(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirectUris must contain at least 1 URI")
	}

	if len(redirectURIs) > authClientRedirectURIsMax {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirectUris must contain at most %d URIs", authClientRedirectURIsMax)
	}

	for index, redirectURI := range redirectURIs {
		if slices.Contains(redirectURIs[:index], redirectURI) {
			return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI %q is duplicated", redirectURI)
		}
	}

	return slices.Clone(redirectURIs), nil
}

// Matches compares exactly, except that an http loopback URI matches on any port (RFC 8252 §7.3).
func (redirectURI AuthClientRedirectURI) Matches(requested AuthClientRedirectURI) bool {
	if redirectURI == requested {
		return true
	}

	return redirectURI.isLoopbackHTTP() && redirectURI.withoutPort() == requested.withoutPort()
}

func (redirectURI AuthClientRedirectURI) String() string {
	return redirectURI.val
}

func (redirectURI AuthClientRedirectURI) MarshalJSON() ([]byte, error) {
	return json.Marshal(redirectURI.val)
}

func (redirectURI *AuthClientRedirectURI) UnmarshalJSON(data []byte) error {
	var val string
	if err := json.Unmarshal(data, &val); err != nil {
		return err
	}

	parsed, err := NewAuthClientRedirectURI(val)
	if err != nil {
		return err
	}

	*redirectURI = parsed
	return nil
}

func (redirectURI AuthClientRedirectURI) MarshalText() ([]byte, error) {
	return []byte(redirectURI.val), nil
}

func (redirectURI *AuthClientRedirectURI) UnmarshalText(text []byte) error {
	parsed, err := NewAuthClientRedirectURI(string(text))
	if err != nil {
		return err
	}

	*redirectURI = parsed
	return nil
}

func (redirectURI AuthClientRedirectURI) isLoopbackHTTP() bool {
	parsed, err := url.Parse(redirectURI.val)
	return err == nil && parsed.Scheme == "http" && slices.Contains([]string{"localhost", "127.0.0.1", "::1"}, parsed.Hostname())
}

// withoutPort edits the raw string, since url.URL.String() would normalize the rest of the URI.
func (redirectURI AuthClientRedirectURI) withoutPort() string {
	parsed, err := url.Parse(redirectURI.val)
	if err != nil {
		return redirectURI.val
	}

	return strings.Replace(redirectURI.val, parsed.Host, strings.TrimSuffix(parsed.Host, ":"+parsed.Port()), 1)
}
