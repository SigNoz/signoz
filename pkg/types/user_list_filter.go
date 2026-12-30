package types

import (
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	UserListDSLKeyName      = UserListDSLKey{valuer.NewString("name")}
	UserListDSLKeyEmail     = UserListDSLKey{valuer.NewString("email")}
	UserListDSLKeyStatus    = UserListDSLKey{valuer.NewString("status")}
	UserListDSLKeyCreatedAt = UserListDSLKey{valuer.NewString("created_at")}
	UserListDSLKeyUpdatedAt = UserListDSLKey{valuer.NewString("updated_at")}
)

var ErrCodeUserListFilterInvalid = errors.MustNewCode("user_list_filter_invalid")

var UserListReservedOps = map[UserListDSLKey]map[qbtypesv5.FilterOperator]struct{}{
	UserListDSLKeyName:      userListStringSearchOps(),
	UserListDSLKeyEmail:     userListStringSearchOps(),
	UserListDSLKeyStatus:    userListOpsSet(qbtypesv5.FilterOperatorEqual, qbtypesv5.FilterOperatorNotEqual, qbtypesv5.FilterOperatorIn, qbtypesv5.FilterOperatorNotIn),
	UserListDSLKeyCreatedAt: userListNumericRangeOps(),
	UserListDSLKeyUpdatedAt: userListNumericRangeOps(),
}

type UserListDSLKey struct{ valuer.String }

func (UserListDSLKey) Enum() []any {
	return []any{UserListDSLKeyCreatedAt, UserListDSLKeyEmail, UserListDSLKeyName, UserListDSLKeyStatus, UserListDSLKeyUpdatedAt}
}

func UserListReservedFilterKeys() []UserListDSLKey {
	keys := make([]UserListDSLKey, 0, len(UserListReservedOps))
	for key := range UserListReservedOps {
		keys = append(keys, key)
	}
	slices.SortFunc(keys, func(a, b UserListDSLKey) int {
		return strings.Compare(a.StringValue(), b.StringValue())
	})

	return keys
}

func userListStringSearchOps() map[qbtypesv5.FilterOperator]struct{} {
	return userListOpsSet(
		qbtypesv5.FilterOperatorEqual, qbtypesv5.FilterOperatorNotEqual,
		qbtypesv5.FilterOperatorLike, qbtypesv5.FilterOperatorNotLike,
		qbtypesv5.FilterOperatorILike, qbtypesv5.FilterOperatorNotILike,
		qbtypesv5.FilterOperatorContains, qbtypesv5.FilterOperatorNotContains,
		qbtypesv5.FilterOperatorRegexp, qbtypesv5.FilterOperatorNotRegexp,
		qbtypesv5.FilterOperatorIn, qbtypesv5.FilterOperatorNotIn,
	)
}

func userListNumericRangeOps() map[qbtypesv5.FilterOperator]struct{} {
	return userListOpsSet(
		qbtypesv5.FilterOperatorEqual, qbtypesv5.FilterOperatorNotEqual,
		qbtypesv5.FilterOperatorLessThan, qbtypesv5.FilterOperatorLessThanOrEq,
		qbtypesv5.FilterOperatorGreaterThan, qbtypesv5.FilterOperatorGreaterThanOrEq,
		qbtypesv5.FilterOperatorBetween, qbtypesv5.FilterOperatorNotBetween,
	)
}

func userListOpsSet(ops ...qbtypesv5.FilterOperator) map[qbtypesv5.FilterOperator]struct{} {
	set := make(map[qbtypesv5.FilterOperator]struct{}, len(ops))
	for _, op := range ops {
		set[op] = struct{}{}
	}
	return set
}
