package inframonitoringtypes

import (
	"encoding/json/jsontext"
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/jsonschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

type Clusters struct {
	Type                   ResponseType           `json:"type" required:"true"`
	Records                []ClusterRecord        `json:"records" required:"true" nullable:"false"`
	Total                  int                    `json:"total" required:"true"`
	EndTimeBeforeRetention bool                   `json:"endTimeBeforeRetention" required:"true"`
	Warning                *qbtypes.QueryWarnData `json:"warning,omitempty"`
}

type ClusterRecord struct {
	// TODO(nikhilmantri0902): once the underlying attr key is migrated to
	// k8s.cluster.uid (see ClusterNameAttrKey), surface ClusterUID alongside
	// (or replace) ClusterName.
	ClusterName              string                `json:"clusterName" required:"true"`
	ClusterCPU               float64               `json:"clusterCPU" required:"true"`
	ClusterCPUAllocatable    float64               `json:"clusterCPUAllocatable" required:"true"`
	ClusterMemory            float64               `json:"clusterMemory" required:"true"`
	ClusterMemoryAllocatable float64               `json:"clusterMemoryAllocatable" required:"true"`
	NodeCountsByReadiness    NodeCountsByReadiness `json:"nodeCountsByReadiness" required:"true"`
	PodCountsByStatus        PodCountsByStatus     `json:"podCountsByStatus" required:"true"`
	Counts                   struct {
		Nodes        int64 `json:"nodes" required:"true"`
		Namespaces   int64 `json:"namespaces" required:"true"`
		Deployments  int64 `json:"deployments" required:"true"`
		DaemonSets   int64 `json:"daemonSets" required:"true"`
		Jobs         int64 `json:"jobs" required:"true"`
		StatefulSets int64 `json:"statefulSets" required:"true"`
	} `json:"counts" required:"true"`
	Meta map[string]string `json:"meta" required:"true"`
}

// PostableClusters is the request body for the v2 clusters list API.
type PostableClusters struct {
	Start   int64                `json:"start" required:"true"`
	End     int64                `json:"end" required:"true"`
	Filter  *ClusterFilter       `json:"filter"`
	GroupBy []qbtypes.GroupByKey `json:"groupBy"`
	OrderBy *qbtypes.OrderBy     `json:"orderBy"`
	Offset  int                  `json:"offset"`
	Limit   int                  `json:"limit" required:"true"`
}

// ClusterFilter is the attribute filter plus optional secondary filters on the
// derived pod display status(es) (see PodStatus; matches any listed, OR) and node
// readiness (see NodeCondition; matches any listed, OR). Empty FilterByPodStatus / FilterByNodeReadiness = off.
type ClusterFilter struct {
	qbtypes.Filter        `json:",inline"`
	FilterByPodStatus     []PodStatus     `json:"filterByPodStatus"`
	FilterByNodeReadiness []NodeCondition `json:"filterByNodeReadiness"`
}

// Validate ensures PostableClusters contains acceptable values.
func (req *PostableClusters) Validate() error {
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
		for _, c := range req.Filter.FilterByNodeReadiness {
			if !c.IsFilterable() {
				return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid filter by node readiness: %s", c)
			}
		}
	}

	if req.OrderBy != nil {
		if !slices.Contains(ClustersValidOrderByKeys, req.OrderBy.Key.Name) {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by key: %s", req.OrderBy.Key.Name)
		}
		if req.OrderBy.Direction != qbtypes.OrderDirectionAsc && req.OrderBy.Direction != qbtypes.OrderDirectionDesc {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid order by direction: %s", req.OrderBy.Direction)
		}
		if req.OrderBy.Key.Name == ClusterNameAttrKey && len(req.GroupBy) > 0 {
			return errors.NewInvalidInputf(errors.CodeInvalidInput, "order by '%s' is only allowed when groupBy is empty", ClusterNameAttrKey)
		}
	}

	return nil
}

// UnmarshalJSONFrom validates input immediately after decoding.
func (req *PostableClusters) UnmarshalJSONFrom(decoder *jsontext.Decoder) error {
	type raw PostableClusters
	var decoded raw
	if err := jsonschema.UnmarshalFrom(decoder, &decoded); err != nil {
		return err
	}
	*req = PostableClusters(decoded)
	return req.Validate()
}
