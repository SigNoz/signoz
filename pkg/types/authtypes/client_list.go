package authtypes

import (
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	DefaultAuthClientListLimit = 20
	MaxAuthClientListLimit     = 200
	MaxAuthClientListQueryLen  = 1024
)

var (
	AuthClientListSortCreatedAt = AuthClientListSort{valuer.NewString("created_at")}
	AuthClientListSortUpdatedAt = AuthClientListSort{valuer.NewString("updated_at")}
	AuthClientListSortName      = AuthClientListSort{valuer.NewString("name")}
)

var (
	AuthClientListOrderAsc  = AuthClientListOrder{valuer.NewString("asc")}
	AuthClientListOrderDesc = AuthClientListOrder{valuer.NewString("desc")}
)

var ErrCodeAuthClientListInvalid = errors.MustNewCode("auth_client_list_invalid")

type AuthClientListSort struct{ valuer.String }

type AuthClientListOrder struct{ valuer.String }

type ListAuthClientsParams struct {
	Query  string              `query:"query" json:"query" description:"A filter expression over the reserved keys name, display_name, type, enabled, created_at and updated_at using the SigNoz filter grammar: comparisons such as =, !=, CONTAINS, LIKE, IN, < and >, single-quoted strings, true or false for enabled, RFC3339 timestamps in quotes for created_at and updated_at, combined with AND, OR and NOT, for example type = 'custom' AND enabled = true. A bare or quoted token without a key matches name or display_name case-insensitively. At most 1024 characters. Empty matches every auth client."`
	Sort   AuthClientListSort  `query:"sort" json:"sort" description:"The sort column: created_at (default), updated_at or name."`
	Order  AuthClientListOrder `query:"order" json:"order" description:"The sort order: asc or desc (default)."`
	Limit  int                 `query:"limit" json:"limit" description:"The page size; defaults to 20 and is capped at 200."`
	Offset int                 `query:"offset" json:"offset" description:"The number of auth clients to skip; defaults to 0."`
}

type ListableAuthClient struct {
	ID          valuer.UUID    `json:"id" required:"true" description:"The ID of the auth client."`
	Name        string         `json:"name" required:"true" description:"The unique name of the auth client in its organisation."`
	DisplayName string         `json:"displayName" required:"true" description:"The human-readable name of the auth client."`
	Type        AuthClientType `json:"type" required:"true" description:"managed for auth clients SigNoz provisions; custom for auth clients created through the API."`
	Enabled     bool           `json:"enabled" required:"true" description:"Whether the auth client can be used to authorize."`
	CreatedAt   time.Time      `json:"createdAt" required:"true" description:"When the auth client was created."`
	UpdatedAt   time.Time      `json:"updatedAt" required:"true" description:"When the auth client was last updated."`
}

type ListableAuthClients struct {
	AuthClients      []*ListableAuthClient  `json:"authClients" required:"true" nullable:"false" description:"The auth clients on this page."`
	Total            int64                  `json:"total" required:"true" description:"The number of auth clients the filter matches across all pages."`
	ReservedKeywords []AuthClientListDSLKey `json:"reservedKeywords" required:"true" nullable:"false" description:"The filter keys the query accepts."`
}

func NewListableAuthClients(clients []*AuthClient, total int64) *ListableAuthClients {
	listables := make([]*ListableAuthClient, len(clients))
	for index, client := range clients {
		listables[index] = &ListableAuthClient{
			ID:          client.ID,
			Name:        client.Name,
			DisplayName: client.DisplayName,
			Type:        client.Type,
			Enabled:     client.Enabled,
			CreatedAt:   client.CreatedAt,
			UpdatedAt:   client.UpdatedAt,
		}
	}

	return &ListableAuthClients{AuthClients: listables, Total: total, ReservedKeywords: AuthClientListReservedFilterKeys()}
}

func (AuthClientListSort) Enum() []any {
	return []any{AuthClientListSortCreatedAt, AuthClientListSortName, AuthClientListSortUpdatedAt}
}

func (sort AuthClientListSort) IsValid() bool {
	return slices.ContainsFunc(sort.Enum(), func(value any) bool { return value == sort })
}

func (AuthClientListOrder) Enum() []any {
	return []any{AuthClientListOrderAsc, AuthClientListOrderDesc}
}

func (order AuthClientListOrder) IsValid() bool {
	return slices.ContainsFunc(order.Enum(), func(value any) bool { return value == order })
}

func (params *ListAuthClientsParams) Validate() error {
	if count := utf8.RuneCountInString(params.Query); count > MaxAuthClientListQueryLen {
		return errors.NewInvalidInputf(ErrCodeAuthClientListInvalid, "query cannot be longer than %d characters, got %d", MaxAuthClientListQueryLen, count)
	}

	if !params.Sort.IsZero() && !params.Sort.IsValid() {
		return errors.NewInvalidInputf(ErrCodeAuthClientListInvalid, "invalid sort %q, expected one of: %s", params.Sort, formatAllowedAuthClientListValues(AuthClientListSort{}.Enum()))
	}

	if !params.Order.IsZero() && !params.Order.IsValid() {
		return errors.NewInvalidInputf(ErrCodeAuthClientListInvalid, "invalid order %q, expected one of: %s", params.Order, formatAllowedAuthClientListValues(AuthClientListOrder{}.Enum()))
	}

	if params.Sort.IsZero() {
		params.Sort = AuthClientListSortCreatedAt
	}

	if params.Order.IsZero() {
		params.Order = AuthClientListOrderDesc
	}

	if params.Limit == 0 {
		params.Limit = DefaultAuthClientListLimit
	} else if params.Limit < 0 {
		return errors.NewInvalidInputf(ErrCodeAuthClientListInvalid, "invalid limit %d, must be a positive integer", params.Limit)
	} else if params.Limit > MaxAuthClientListLimit {
		params.Limit = MaxAuthClientListLimit
	}

	if params.Offset < 0 {
		return errors.NewInvalidInputf(ErrCodeAuthClientListInvalid, "invalid offset %d, must be a non-negative integer", params.Offset)
	}

	return nil
}

func formatAllowedAuthClientListValues(enum []any) string {
	values := make([]string, 0, len(enum))
	for _, value := range enum {
		stringValuer, ok := value.(interface{ StringValue() string })
		if !ok {
			continue
		}

		values = append(values, "`"+stringValuer.StringValue()+"`")
	}
	slices.Sort(values)

	return strings.Join(values, ", ")
}
