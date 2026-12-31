package derivedmetrictypes

import (
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	DefaultListLimit = 20
	MaxListLimit     = 200
)

var ErrCodeDerivedMetricListInvalid = errors.MustNewCode("derived_metric_list_invalid")

var (
	ListSortCreatedAt = ListSort{valuer.NewString("created_at")}
	ListSortName      = ListSort{valuer.NewString("name")}
)

var (
	ListOrderAsc  = ListOrder{valuer.NewString("asc")}
	ListOrderDesc = ListOrder{valuer.NewString("desc")}
)

type ListSort struct{ valuer.String }

type ListOrder struct{ valuer.String }

type ListDefinitionsParams struct {
	Sort   ListSort  `query:"sort" json:"sort" description:"The sort column: created_at (default) or name."`
	Order  ListOrder `query:"order" json:"order" description:"The sort order: asc or desc (default)."`
	Limit  int       `query:"limit" json:"limit" description:"The page size; defaults to 20 and is capped at 200."`
	Offset int       `query:"offset" json:"offset" description:"The number of derived metrics to skip; defaults to 0."`
}

type ListableDefinitions struct {
	Definitions []*Definition `json:"definitions" required:"true" nullable:"false" description:"The active derived metrics on this page."`
	Total       int64         `json:"total" required:"true" description:"The number of active derived metrics across all pages."`
	Deployment  *Deployment   `json:"deployment" required:"true" nullable:"true" description:"Whether collectors run the latest version of the definitions; null before the first create."`
}

func NewListableDefinitions(definitions []*Definition, total int64, deployment *Deployment) *ListableDefinitions {
	return &ListableDefinitions{Definitions: definitions, Total: total, Deployment: deployment}
}

func (ListSort) Enum() []any {
	return []any{ListSortCreatedAt, ListSortName}
}

func (sort ListSort) IsValid() bool {
	return slices.ContainsFunc(sort.Enum(), func(value any) bool { return value == sort })
}

func (ListOrder) Enum() []any {
	return []any{ListOrderAsc, ListOrderDesc}
}

func (order ListOrder) IsValid() bool {
	return slices.ContainsFunc(order.Enum(), func(value any) bool { return value == order })
}

// Validate fills the defaults of every omitted parameter and caps the limit.
func (params *ListDefinitionsParams) Validate() error {
	if !params.Sort.IsZero() && !params.Sort.IsValid() {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricListInvalid, "invalid sort %q, expected %q or %q", params.Sort.StringValue(), ListSortCreatedAt.StringValue(), ListSortName.StringValue())
	}
	if !params.Order.IsZero() && !params.Order.IsValid() {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricListInvalid, "invalid order %q, expected %q or %q", params.Order.StringValue(), ListOrderAsc.StringValue(), ListOrderDesc.StringValue())
	}
	if params.Limit < 0 {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricListInvalid, "invalid limit %d, must be a positive integer", params.Limit)
	}
	if params.Offset < 0 {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricListInvalid, "invalid offset %d, must be a non-negative integer", params.Offset)
	}

	if params.Sort.IsZero() {
		params.Sort = ListSortCreatedAt
	}
	if params.Order.IsZero() {
		params.Order = ListOrderDesc
	}
	if params.Limit == 0 {
		params.Limit = DefaultListLimit
	}
	params.Limit = min(params.Limit, MaxListLimit)
	return nil
}
