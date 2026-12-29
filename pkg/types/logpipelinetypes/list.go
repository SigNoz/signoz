package logpipelinetypes

import (
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/types"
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

type ListableLogPipeline struct {
	types.Identifiable
	types.TimeAuditable
	types.UserAuditable
	Name        string `json:"name" required:"true" description:"The machine name of the pipeline, a DNS-1123 label unique within the organization. Immutable after creation."`
	DisplayName string `json:"displayName" required:"true" description:"The name shown to people."`
	Description string `json:"description" required:"true" description:"What the pipeline is for. Empty when not set."`
	State       State  `json:"state" required:"true" description:"Only an enabled pipeline runs on collectors."`
	Filter      string `json:"filter" required:"true" description:"Selects the logs the pipeline processes, such as resource.service.name = 'nginx' AND body CONTAINS 'timeout'. Conditions are field, operator and value, joined by AND, OR and NOT (...). A field is resource.<key>, attribute.<key>, body, body.<path>, severity_text, severity_number, or a bare key, looked up in resource, then attributes, then a map body; operators are =, !=, <, <=, >, >=, IN [...], NOT IN [...], CONTAINS, NOT CONTAINS, REGEXP, NOT REGEXP, EXISTS and NOT EXISTS."`
}

type ListableLogPipelines struct {
	Pipelines        []*ListableLogPipeline  `json:"pipelines" required:"true" nullable:"false" description:"The pipelines on this page, in the order they run. Get a pipeline for its spec."`
	Total            int64                   `json:"total" required:"true" description:"The number of pipelines the filter matches across all pages."`
	ReservedKeywords []LogPipelineListDSLKey `json:"reservedKeywords" required:"true" nullable:"false" description:"The filter keys the query accepts."`
}

func NewListableLogPipelines(pipelines []*LogPipeline, total int64) *ListableLogPipelines {
	listables := make([]*ListableLogPipeline, len(pipelines))
	for idx, pipeline := range pipelines {
		listables[idx] = &ListableLogPipeline{
			Identifiable:  pipeline.Identifiable,
			TimeAuditable: pipeline.TimeAuditable,
			UserAuditable: pipeline.UserAuditable,
			Name:          pipeline.Name,
			DisplayName:   pipeline.DisplayName,
			Description:   pipeline.Description,
			State:         pipeline.State,
			Filter:        pipeline.Filter,
		}
	}

	return &ListableLogPipelines{Pipelines: listables, Total: total, ReservedKeywords: LogPipelineListReservedFilterKeys()}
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
