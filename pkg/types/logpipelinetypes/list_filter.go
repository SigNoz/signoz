package logpipelinetypes

import (
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypesv5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	LogPipelineListDSLKeyName        = LogPipelineListDSLKey{valuer.NewString("name")}
	LogPipelineListDSLKeyDisplayName = LogPipelineListDSLKey{valuer.NewString("display_name")}
	LogPipelineListDSLKeyState       = LogPipelineListDSLKey{valuer.NewString("state")}
	LogPipelineListDSLKeyCreatedAt   = LogPipelineListDSLKey{valuer.NewString("created_at")}
	LogPipelineListDSLKeyUpdatedAt   = LogPipelineListDSLKey{valuer.NewString("updated_at")}
)

var ErrCodeLogPipelineListFilterInvalid = errors.MustNewCode("log_pipeline_list_filter_invalid")

var LogPipelineListReservedOps = map[LogPipelineListDSLKey]map[qbtypesv5.FilterOperator]struct{}{
	LogPipelineListDSLKeyName: {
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
	LogPipelineListDSLKeyDisplayName: {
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
	LogPipelineListDSLKeyState: {
		qbtypesv5.FilterOperatorEqual:    {},
		qbtypesv5.FilterOperatorNotEqual: {},
		qbtypesv5.FilterOperatorIn:       {},
		qbtypesv5.FilterOperatorNotIn:    {},
	},
	LogPipelineListDSLKeyCreatedAt: {
		qbtypesv5.FilterOperatorEqual:           {},
		qbtypesv5.FilterOperatorNotEqual:        {},
		qbtypesv5.FilterOperatorLessThan:        {},
		qbtypesv5.FilterOperatorLessThanOrEq:    {},
		qbtypesv5.FilterOperatorGreaterThan:     {},
		qbtypesv5.FilterOperatorGreaterThanOrEq: {},
		qbtypesv5.FilterOperatorBetween:         {},
		qbtypesv5.FilterOperatorNotBetween:      {},
	},
	LogPipelineListDSLKeyUpdatedAt: {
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

type LogPipelineListDSLKey struct{ valuer.String }

func (LogPipelineListDSLKey) Enum() []any {
	return []any{LogPipelineListDSLKeyCreatedAt, LogPipelineListDSLKeyDisplayName, LogPipelineListDSLKeyName, LogPipelineListDSLKeyState, LogPipelineListDSLKeyUpdatedAt}
}

func LogPipelineListReservedFilterKeys() []LogPipelineListDSLKey {
	keys := make([]LogPipelineListDSLKey, 0, len(LogPipelineListReservedOps))
	for key := range LogPipelineListReservedOps {
		keys = append(keys, key)
	}

	slices.SortFunc(keys, func(a, b LogPipelineListDSLKey) int {
		return strings.Compare(a.StringValue(), b.StringValue())
	})

	return keys
}
