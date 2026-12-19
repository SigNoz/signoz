package types

import (
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	DefaultUserListLimit = 20
	MaxUserListLimit     = 200
	MaxUserListQueryLen  = 1024
)

var (
	UserListSortCreatedAt = UserListSort{valuer.NewString("created_at")}
	UserListSortUpdatedAt = UserListSort{valuer.NewString("updated_at")}
	UserListSortName      = UserListSort{valuer.NewString("name")}
	UserListSortEmail     = UserListSort{valuer.NewString("email")}
)

var (
	UserListOrderAsc  = UserListOrder{valuer.NewString("asc")}
	UserListOrderDesc = UserListOrder{valuer.NewString("desc")}
)

var ErrCodeUserListInvalid = errors.MustNewCode("user_list_invalid")

type UserListSort struct{ valuer.String }

type UserListOrder struct{ valuer.String }

type ListUsersParams struct {
	Query  string        `query:"query" json:"query" description:"A filter expression over the reserved keys name, email, status, created_at and updated_at using the SigNoz filter grammar: comparisons such as =, !=, CONTAINS, LIKE, IN, < and >, single-quoted strings, RFC3339 timestamps in quotes for created_at and updated_at, combined with AND, OR and NOT, for example name CONTAINS 'ada' AND status = 'active'. A bare or quoted token without a key matches name or email case-insensitively. At most 1024 characters. Empty matches every user."`
	Sort   UserListSort  `query:"sort" json:"sort" description:"The sort column: created_at (default), updated_at, name or email."`
	Order  UserListOrder `query:"order" json:"order" description:"The sort order: asc or desc (default)."`
	Limit  int           `query:"limit" json:"limit" description:"The page size; defaults to 20 and is capped at 200."`
	Offset int           `query:"offset" json:"offset" description:"The number of users to skip; defaults to 0."`
}

type ListUsersOptions struct {
	ExcludeRoot bool
}

type ListableUsers struct {
	Users            []*User          `json:"users" required:"true" nullable:"false" description:"The users on this page."`
	Total            int64            `json:"total" required:"true" description:"The number of users the filter matches across all pages."`
	ReservedKeywords []UserListDSLKey `json:"reservedKeywords" required:"true" nullable:"false" description:"The filter keys the query accepts."`
}

func NewListUsersOptions(excludeRoot bool) ListUsersOptions {
	return ListUsersOptions{ExcludeRoot: excludeRoot}
}

func NewListableUsers(users []*User, total int64) *ListableUsers {
	if users == nil {
		users = make([]*User, 0)
	}

	return &ListableUsers{Users: users, Total: total, ReservedKeywords: UserListReservedFilterKeys()}
}

func (UserListSort) Enum() []any {
	return []any{UserListSortCreatedAt, UserListSortEmail, UserListSortName, UserListSortUpdatedAt}
}

func (sort UserListSort) IsValid() bool {
	return slices.ContainsFunc(sort.Enum(), func(value any) bool { return value == sort })
}

func (UserListOrder) Enum() []any {
	return []any{UserListOrderAsc, UserListOrderDesc}
}

func (order UserListOrder) IsValid() bool {
	return slices.ContainsFunc(order.Enum(), func(value any) bool { return value == order })
}

func (params *ListUsersParams) Validate() error {
	if count := utf8.RuneCountInString(params.Query); count > MaxUserListQueryLen {
		return errors.NewInvalidInputf(ErrCodeUserListInvalid, "query cannot be longer than %d characters, got %d", MaxUserListQueryLen, count)
	}

	if !params.Sort.IsZero() && !params.Sort.IsValid() {
		return errors.NewInvalidInputf(ErrCodeUserListInvalid, "invalid sort %q, expected one of: %s", params.Sort, formatAllowedUserListValues(UserListSort{}.Enum()))
	}

	if !params.Order.IsZero() && !params.Order.IsValid() {
		return errors.NewInvalidInputf(ErrCodeUserListInvalid, "invalid order %q, expected one of: %s", params.Order, formatAllowedUserListValues(UserListOrder{}.Enum()))
	}

	if params.Sort.IsZero() {
		params.Sort = UserListSortCreatedAt
	}

	if params.Order.IsZero() {
		params.Order = UserListOrderDesc
	}

	if params.Limit == 0 {
		params.Limit = DefaultUserListLimit
	} else if params.Limit < 0 {
		return errors.NewInvalidInputf(ErrCodeUserListInvalid, "invalid limit %d, must be a positive integer", params.Limit)
	} else if params.Limit > MaxUserListLimit {
		params.Limit = MaxUserListLimit
	}

	if params.Offset < 0 {
		return errors.NewInvalidInputf(ErrCodeUserListInvalid, "invalid offset %d, must be a non-negative integer", params.Offset)
	}

	return nil
}

func formatAllowedUserListValues(enum []any) string {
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
