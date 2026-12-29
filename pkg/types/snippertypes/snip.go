package snippertypes

import (
	"crypto/sha256"
	"encoding/hex"
	"net/url"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/uptrace/bun"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const MaxURLLength = 64 * 1024

var (
	ErrCodeSnipNotFound        = errors.MustNewCode("snip_not_found")
	ErrCodeSnipAlreadyExists   = errors.MustNewCode("snip_already_exists")
	ErrCodeSnipInvalidURL      = errors.MustNewCode("snip_invalid_url")
	ErrCodeSnipInvalidSource   = errors.MustNewCode("snip_invalid_source")
	ErrCodeSnipPayloadTooLarge = errors.MustNewCode("snip_payload_too_large")

	SourceUser   = Source{valuer.NewString("user")}
	SourceSystem = Source{valuer.NewString("system")}

	disallowedPathPrefixes = []string{"/api", "/login", "/logout", "/signup", "/s"}
)

type Source struct {
	valuer.String
}

type PostableSnip struct {
	URL string `json:"url" required:"true" description:"Relative URL to shorten."`
}

type GettableSnip = Snip

type Snip struct {
	bun.BaseModel `bun:"table:snip,alias:snip"`

	types.Identifiable
	types.TimeAuditable
	OrgID       valuer.UUID `json:"-" bun:"org_id,type:text,notnull"`
	Source      Source      `json:"source" required:"true" bun:"source,type:text,notnull" description:"Origin of the snip: user or system."`
	ContentHash string      `json:"-" bun:"content_hash,type:text,notnull"`
	Path        string      `json:"path" required:"true" bun:"path,type:text,notnull" description:"Relative URL path."`
	Query       string      `json:"query,omitempty" bun:"query,type:text,nullzero" description:"Canonical query string without leading '?'."`
	Fragment    string      `json:"fragment,omitempty" bun:"fragment,type:text,nullzero" description:"Canonical URL fragment without leading '#'."`
	LastSeenAt  time.Time   `json:"lastSeenAt" required:"true" bun:"last_seen_at,notnull" description:"Last time this snip was resolved."`
}

func NewSource(source string) (Source, error) {
	candidate := Source{valuer.NewString(source)}
	if !candidate.IsValid() {
		return Source{}, errors.NewInvalidInputf(ErrCodeSnipInvalidSource, "invalid snip source %q, must be one of user, system", source)
	}
	return candidate, nil
}

func NewSnip(orgID valuer.UUID, source Source, rawURL string) (*Snip, error) {
	if orgID.IsZero() {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "orgID is required")
	}
	if !source.IsValid() {
		return nil, errors.NewInvalidInputf(ErrCodeSnipInvalidSource, "invalid snip source %q, must be one of user, system", source.StringValue())
	}

	targetPath, query, fragment, err := parseAndValidateURL(rawURL)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()

	return &Snip{
		Identifiable: types.Identifiable{
			ID: valuer.GenerateUUID(),
		},
		TimeAuditable: types.TimeAuditable{
			CreatedAt: now,
			UpdatedAt: now,
		},
		OrgID:       orgID,
		Source:      source,
		ContentHash: computeContentHash(source, targetPath, query, fragment),
		Path:        targetPath,
		Query:       query,
		Fragment:    fragment,
		LastSeenAt:  now,
	}, nil
}

func (Source) Enum() []any {
	return []any{SourceUser, SourceSystem}
}

func (source Source) IsValid() bool {
	return slices.ContainsFunc(source.Enum(), func(v any) bool { return v == source })
}

func (snip *Snip) Validate() error {
	if snip.OrgID.IsZero() {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "orgID is required")
	}
	if !snip.Source.IsValid() {
		return errors.NewInvalidInputf(ErrCodeSnipInvalidSource, "invalid snip source %q, must be one of user, system", snip.Source.StringValue())
	}
	if snip.ContentHash == "" {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "contentHash is required")
	}
	if _, _, _, err := parseAndValidateURL(snip.URL()); err != nil {
		return err
	}
	return nil
}

func (snip *Snip) Touch(now time.Time) {
	ts := now.UTC()
	snip.LastSeenAt = ts
	snip.UpdatedAt = ts
}

func (snip *Snip) URL() string {
	var b strings.Builder
	b.WriteString(snip.Path)
	if snip.Query != "" {
		b.WriteByte('?')
		b.WriteString(snip.Query)
	}
	if snip.Fragment != "" {
		b.WriteByte('#')
		b.WriteString(snip.Fragment)
	}
	return b.String()
}

func parseAndValidateURL(rawURL string) (string, string, string, error) {
	if rawURL == "" {
		return "", "", "", errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url is required")
	}
	if len(rawURL) > MaxURLLength {
		return "", "", "", errors.NewInvalidInputf(ErrCodeSnipPayloadTooLarge, "url exceeds maximum length of %d bytes", MaxURLLength)
	}
	// Reject ASCII control chars, unencoded spaces, and backslashes, which browsers normalize or strip into open redirects.
	for _, r := range rawURL {
		if r <= 0x20 || r == 0x7f || r == '\\' {
			return "", "", "", errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url contains disallowed characters")
		}
	}

	parsed, err := url.Parse(rawURL)
	if err != nil || parsed.Scheme != "" || parsed.Host != "" || parsed.User != nil || parsed.Opaque != "" {
		return "", "", "", errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url must be a valid relative path")
	}

	if err := validatePath(parsed.Path); err != nil {
		return "", "", "", err
	}

	return parsed.EscapedPath(), sortRawParams(parsed.RawQuery), sortRawParams(parsed.EscapedFragment()), nil
}

func validatePath(decodedPath string) error {
	if !strings.HasPrefix(decodedPath, "/") || strings.HasPrefix(decodedPath, "//") {
		return errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url must be a relative path starting with /")
	}
	if strings.ContainsRune(decodedPath, '\\') {
		return errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url path contains disallowed characters")
	}
	if slices.Contains(strings.Split(decodedPath, "/"), "..") {
		return errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url path must not contain traversal segments")
	}

	lower := strings.ToLower(path.Clean(decodedPath))
	for _, prefix := range disallowedPathPrefixes {
		if lower == prefix || strings.HasPrefix(lower, prefix+"/") {
			return errors.NewInvalidInputf(ErrCodeSnipInvalidURL, "url path %q is not allowed", prefix)
		}
	}
	return nil
}

func sortRawParams(raw string) string {
	if raw == "" || !strings.Contains(raw, "&") {
		return raw
	}
	parts := strings.Split(raw, "&")
	slices.SortFunc(parts, func(a, b string) int {
		keyA, _, _ := strings.Cut(a, "=")
		keyB, _, _ := strings.Cut(b, "=")
		if c := strings.Compare(keyA, keyB); c != 0 {
			return c
		}
		return strings.Compare(a, b)
	})
	return strings.Join(parts, "&")
}

func computeContentHash(source Source, targetPath, query, fragment string) string {
	h := sha256.New()
	// Separate fields with NUL bytes (rejected in inputs) so different splits like /a?b and /ab cannot collide.
	h.Write([]byte(source.StringValue()))
	h.Write([]byte{0})
	h.Write([]byte(targetPath))
	h.Write([]byte{0})
	h.Write([]byte(query))
	h.Write([]byte{0})
	h.Write([]byte(fragment))
	return hex.EncodeToString(h.Sum(nil))
}
