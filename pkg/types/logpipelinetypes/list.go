package logpipelinetypes

import (
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	DefaultLogPipelineListLimit = 20
	MaxLogPipelineListLimit     = 200
	MaxLogPipelineListQueryLen  = 1024
)

type ListLogPipelinesParams struct {
	Query  string `query:"query" json:"query" description:"A filter expression over the reserved keys name, display_name, state, created_at and updated_at using the SigNoz filter grammar: comparisons such as =, !=, CONTAINS, LIKE, IN, < and >, single-quoted strings, RFC3339 timestamps in quotes for created_at and updated_at, combined with AND, OR and NOT, for example state = 'enabled' AND name CONTAINS 'nginx'. A bare or quoted token without a key matches name or display_name case-insensitively. At most 1024 characters. Empty matches every pipeline."`
	Limit  int    `query:"limit" json:"limit" description:"The page size; defaults to 20 and is capped at 200."`
	Offset int    `query:"offset" json:"offset" description:"The number of pipelines to skip; defaults to 0."`
}

type ListableLogPipelines struct {
	Pipelines        []*GettableLogPipeline  `json:"pipelines" required:"true" nullable:"false" description:"The pipelines on this page, in the order they run."`
	Total            int64                   `json:"total" required:"true" description:"The number of pipelines the filter matches across all pages."`
	ReservedKeywords []LogPipelineListDSLKey `json:"reservedKeywords" required:"true" nullable:"false" description:"The filter keys the query accepts."`
}

func NewListableLogPipelines(pipelines []*LogPipeline, total int64, knownKeys map[string][]*telemetrytypes.TelemetryFieldKey) *ListableLogPipelines {
	gettables := make([]*GettableLogPipeline, len(pipelines))
	for idx, pipeline := range pipelines {
		gettables[idx] = NewGettableLogPipeline(pipeline, knownKeys)
	}

	return &ListableLogPipelines{Pipelines: gettables, Total: total, ReservedKeywords: LogPipelineListReservedFilterKeys()}
}

func (params *ListLogPipelinesParams) Validate() error {
	if count := utf8.RuneCountInString(params.Query); count > MaxLogPipelineListQueryLen {
		return newInvalidInputf("query: cannot be longer than %d characters, got %d", MaxLogPipelineListQueryLen, count)
	}

	if params.Limit == 0 {
		params.Limit = DefaultLogPipelineListLimit
	} else if params.Limit < 0 {
		return newInvalidInputf("limit: must be a positive integer, got %d", params.Limit)
	} else if params.Limit > MaxLogPipelineListLimit {
		params.Limit = MaxLogPipelineListLimit
	}

	if params.Offset < 0 {
		return newInvalidInputf("offset: must be a non-negative integer, got %d", params.Offset)
	}

	return nil
}
