package authtypes

import (
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	AuthClientListDSLKeyName        = AuthClientListDSLKey{valuer.NewString("name")}
	AuthClientListDSLKeyDisplayName = AuthClientListDSLKey{valuer.NewString("display_name")}
	AuthClientListDSLKeyType        = AuthClientListDSLKey{valuer.NewString("type")}
	AuthClientListDSLKeyEnabled     = AuthClientListDSLKey{valuer.NewString("enabled")}
	AuthClientListDSLKeyCreatedAt   = AuthClientListDSLKey{valuer.NewString("created_at")}
	AuthClientListDSLKeyUpdatedAt   = AuthClientListDSLKey{valuer.NewString("updated_at")}
)

var ErrCodeAuthClientListFilterInvalid = errors.MustNewCode("auth_client_list_filter_invalid")

var AuthClientListReservedOps = map[AuthClientListDSLKey]map[qbtypesv5.FilterOperator]struct{}{
	AuthClientListDSLKeyName: {
		qbtypesv5.FilterOperatorEqual:       {},
		qbtypesv5.FilterOperatorNotEqual:    {},
		qbtypesv5.FilterOperatorLike:        {},
		qbtypesv5.FilterOperatorNotLike:     {},
		qbtypesv5.FilterOperatorILike:       {},
		qbtypesv5.FilterOperatorNotILike:    {},
		qbtypesv5.FilterOperatorContains:    {},
		qbtypesv5.FilterOperatorNotContains: {},
		qbtypesv5.FilterOperatorRegexp:      {},
		qbtypesv5.FilterOperatorNotRegexp:   {},
		qbtypesv5.FilterOperatorIn:          {},
		qbtypesv5.FilterOperatorNotIn:       {},
	},
	AuthClientListDSLKeyDisplayName: {
		qbtypesv5.FilterOperatorEqual:       {},
		qbtypesv5.FilterOperatorNotEqual:    {},
		qbtypesv5.FilterOperatorLike:        {},
		qbtypesv5.FilterOperatorNotLike:     {},
		qbtypesv5.FilterOperatorILike:       {},
		qbtypesv5.FilterOperatorNotILike:    {},
		qbtypesv5.FilterOperatorContains:    {},
		qbtypesv5.FilterOperatorNotContains: {},
		qbtypesv5.FilterOperatorRegexp:      {},
		qbtypesv5.FilterOperatorNotRegexp:   {},
		qbtypesv5.FilterOperatorIn:          {},
		qbtypesv5.FilterOperatorNotIn:       {},
	},
	AuthClientListDSLKeyType: {
		qbtypesv5.FilterOperatorEqual:    {},
		qbtypesv5.FilterOperatorNotEqual: {},
		qbtypesv5.FilterOperatorIn:       {},
		qbtypesv5.FilterOperatorNotIn:    {},
	},
	AuthClientListDSLKeyEnabled: {
		qbtypesv5.FilterOperatorEqual:    {},
		qbtypesv5.FilterOperatorNotEqual: {},
	},
	AuthClientListDSLKeyCreatedAt: {
		qbtypesv5.FilterOperatorEqual:           {},
		qbtypesv5.FilterOperatorNotEqual:        {},
		qbtypesv5.FilterOperatorLessThan:        {},
		qbtypesv5.FilterOperatorLessThanOrEq:    {},
		qbtypesv5.FilterOperatorGreaterThan:     {},
		qbtypesv5.FilterOperatorGreaterThanOrEq: {},
		qbtypesv5.FilterOperatorBetween:         {},
		qbtypesv5.FilterOperatorNotBetween:      {},
	},
	AuthClientListDSLKeyUpdatedAt: {
		qbtypesv5.FilterOperatorEqual:           {},
		qbtypesv5.FilterOperatorNotEqual:        {},
		qbtypesv5.FilterOperatorLessThan:        {},
		qbtypesv5.FilterOperatorLessThanOrEq:    {},
		qbtypesv5.FilterOperatorGreaterThan:     {},
		qbtypesv5.FilterOperatorGreaterThanOrEq: {},
		qbtypesv5.FilterOperatorBetween:         {},
		qbtypesv5.FilterOperatorNotBetween:      {},
	},
}

type AuthClientListDSLKey struct{ valuer.String }

func (AuthClientListDSLKey) Enum() []any {
	return []any{AuthClientListDSLKeyCreatedAt, AuthClientListDSLKeyDisplayName, AuthClientListDSLKeyEnabled, AuthClientListDSLKeyName, AuthClientListDSLKeyType, AuthClientListDSLKeyUpdatedAt}
}

func AuthClientListReservedFilterKeys() []AuthClientListDSLKey {
	keys := make([]AuthClientListDSLKey, 0, len(AuthClientListReservedOps))
	for key := range AuthClientListReservedOps {
		keys = append(keys, key)
	}

	slices.SortFunc(keys, func(a, b AuthClientListDSLKey) int {
		return strings.Compare(a.StringValue(), b.StringValue())
	})

	return keys
}
