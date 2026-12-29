package inframonitoringtypes

import (
	"encoding/json/jsontext"
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/jsonschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

type DaemonSets struct {
	Type                   ResponseType           `json:"type" required:"true"`
	Records                []DaemonSetRecord      `json:"records" required:"true" nullable:"false"`
	Total                  int                    `json:"total" required:"true"`
	EndTimeBeforeRetention bool                   `json:"endTimeBeforeRetention" required:"true"`
	Warning                *qbtypes.QueryWarnData `json:"warning,omitempty"`
}

type DaemonSetRecord struct {
	DaemonSetName          string            `json:"daemonSetName" required:"true"`
	DaemonSetCPU           float64           `json:"daemonSetCPU" required:"true"`
	DaemonSetCPURequest    float64           `json:"daemonSetCPURequest" required:"true"`
	DaemonSetCPULimit      float64           `json:"daemonSetCPULimit" required:"true"`
	DaemonSetMemory        float64           `json:"daemonSetMemory" required:"true"`
	DaemonSetMemoryRequest float64           `json:"daemonSetMemoryRequest" required:"true"`
	DaemonSetMemoryLimit   float64           `json:"daemonSetMemoryLimit" required:"true"`
	DesiredNodes           int               `json:"desiredNodes" required:"true"`
	CurrentNodes           int               `json:"currentNodes" required:"true"`
	ReadyNodes             int               `json:"readyNodes" required:"true"`
	MisscheduledNodes      int               `json:"misscheduledNodes" required:"true"`
	PodCountsByStatus      PodCountsByStatus `json:"podCountsByStatus" required:"true"`
	Meta                   map[string]string `json:"meta" required:"true"`
}

// PostableDaemonSets is the request body for the v2 daemonsets list API.
type PostableDaemonSets struct {
	Start   int64                `json:"start" required:"true"`
	End     int64                `json:"end" required:"true"`
	Filter  *DaemonSetFilter     `json:"filter"`
	GroupBy []qbtypes.GroupByKey `json:"groupBy"`
	OrderBy *qbtypes.OrderBy     `json:"orderBy"`
	Offset  int                  `json:"offset"`
	Limit   int                  `json:"limit" required:"true"`
}

// DaemonSetFilter is the attribute filter plus an optional secondary filter on the
// derived pod display status(es) (see PodStatus); matches any listed (OR). Empty = off.
type DaemonSetFilter struct {
	qbtypes.Filter    `json:",inline"`
	FilterByPodStatus []PodStatus `json:"filterByPodStatus"`
}

// Validate ensures PostableDaemonSets contains acceptable values.
func (req *PostableDaemonSets) Validate() error {
	if req == nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "request is nil")
	}

	if req.Start <= 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid start time %d: start must be greater than 0",
			req.Start,
		)
	}

	if req.End <= 0 {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid end time %d: end must be greater than 0",
			req.End,
		)
	}

	if req.Start >= req.End {
		return errors.NewInvalidInputf(
			errors.CodeInvalidInput,
			"invalid time range: start (%d) must be less than end (%d)",
			req.Start,
			req.End,
		)
	}

	if req.Limit < 1 || req.Limit > 5000 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "limit must be between 1 and 5000")
	}

	if req.Offset < 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "offset cannot be negative")
	}

	if req.Filter != nil {
		for _, s := range req.Filter.FilterByPodStatus {
			if !s.IsFilterable() {
				return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid filter by pod status: %s", s)
			}
		}
	}

	if req.OrderBy != nil {
		if !slices.Contains(DaemonSetsValidOrderByKeys, req.OrderBy.Key.Name) {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by key: %s", req.OrderBy.Key.Name)
		}
		if req.OrderBy.Direction != qbtypes.OrderDirectionAsc && req.OrderBy.Direction != qbtypes.OrderDirectionDesc {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by direction: %s", req.OrderBy.Direction)
		}
		if req.OrderBy.Key.Name == DaemonSetNameAttrKey && len(req.GroupBy) > 0 {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "order by '%s' is only allowed when groupBy is empty", DaemonSetNameAttrKey)
		}
	}

	return nil
}

// UnmarshalJSONFrom validates input immediately after decoding.
func (req *PostableDaemonSets) UnmarshalJSONFrom(decoder *jsontext.Decoder) error {
	type raw PostableDaemonSets
	var decoded raw
	if err := jsonschema.UnmarshalFrom(decoder, &decoded); err != nil {
		return err
	}
	*req = PostableDaemonSets(decoded)
	return req.Validate()
}
