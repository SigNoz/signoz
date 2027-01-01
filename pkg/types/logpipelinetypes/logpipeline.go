package logpipelinetypes

import (
	"fmt"
	"strings"
	"time"

	baseplate "github.com/SigNoz/baseplate.go/expr"
	"github.com/uptrace/bun"
	"k8s.io/apimachinery/pkg/util/validation"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	routerOperatorID = "router_signoz"
	noopOperatorID   = "noop"
)

var (
	ErrCodeLogPipelineInvalidInput = errors.MustNewCode("log_pipeline_invalid_input")
	ErrCodeLogPipelineNotFound     = errors.MustNewCode("log_pipeline_not_found")
	ErrCodeLogPipelineNameTaken    = errors.MustNewCode("log_pipeline_name_taken")
	ErrCodeLogPipelineStale        = errors.MustNewCode("log_pipeline_stale")
)

type LogPipeline struct {
	bun.BaseModel `bun:"table:log_pipeline" json:"-"`

	types.Identifiable
	types.TimeAuditable
	types.UserAuditable
	OrgID       valuer.UUID     `json:"-" bun:"org_id,type:text,notnull"`
	Name        string          `json:"name" bun:"name,type:text,notnull" required:"true" description:"The machine name of the pipeline, a DNS-1123 label unique within the organization. Immutable after creation."`
	DisplayName string          `json:"displayName" bun:"display_name,type:text,notnull" required:"true" description:"The name shown to people."`
	Description string          `json:"description" bun:"description,type:text,notnull" required:"true" description:"What the pipeline is for. Empty when not set."`
	State       State           `json:"state" bun:"state,type:text,notnull" required:"true" description:"Only an enabled pipeline runs on collectors."`
	Filter      string          `json:"filter" bun:"filter,type:text,notnull" required:"true" description:"Selects the logs the pipeline processes, as a baseplate expression (https://github.com/SigNoz/baseplate.go/tree/main/expr), such as resource.service.name = 'nginx' AND body CONTAINS 'timeout'."`
	Spec        LogPipelineSpec `json:"spec" bun:"spec,type:text,notnull" required:"true" description:"What the pipeline does to the logs it selects."`
	// Position sorts the pipelines of the org; it may have gaps.
	Position int `json:"-" bun:"position,notnull"`
}

type LogPipelineSpec struct {
	Operators []LogPipelineOperator `json:"operators" required:"true" nullable:"false" description:"The operators, in the order they run. Can be empty."`
}

type GettableLogPipeline = LogPipeline

type PostableLogPipeline struct {
	Name         string          `json:"name" description:"The machine name of the pipeline, a DNS-1123 label (lowercase letters, digits and hyphens, at most 63 characters) unique within the organization. Immutable after creation. Required unless generateName is true, in which case it must be empty."`
	GenerateName bool            `json:"generateName" description:"When true the server derives name from displayName and appends a random suffix. Defaults to false."`
	DisplayName  string          `json:"displayName" required:"true" description:"The name shown to people."`
	Description  string          `json:"description" description:"What the pipeline is for."`
	Filter       string          `json:"filter" required:"true" description:"Selects the logs the pipeline processes, as a baseplate expression (https://github.com/SigNoz/baseplate.go/tree/main/expr), such as resource.service.name = 'nginx' AND body CONTAINS 'timeout'."`
	Spec         LogPipelineSpec `json:"spec" required:"true" description:"What the pipeline does to the logs it selects."`
}

type UpdatableLogPipeline struct {
	DisplayName string          `json:"displayName" required:"true" description:"The name shown to people."`
	Description string          `json:"description" description:"What the pipeline is for. Left out, it is cleared."`
	Filter      string          `json:"filter" required:"true" description:"Selects the logs the pipeline processes, as a baseplate expression (https://github.com/SigNoz/baseplate.go/tree/main/expr), such as resource.service.name = 'nginx' AND body CONTAINS 'timeout'."`
	Spec        LogPipelineSpec `json:"spec" required:"true" description:"The full replacement spec. Fields left out are reset, not preserved."`
	State       State           `json:"state" required:"true" description:"Whether the pipeline runs on collectors."`
	UpdatedAt   time.Time       `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type UpdatableLogPipelinePosition struct {
	IDs []valuer.UUID `json:"ids" required:"true" nullable:"false" description:"The ids of all the pipelines, in the order they should run."`
}

type LogPipelineMove struct {
	ID   valuer.UUID `bun:"id,type:text"`
	From int         `bun:"from_position"`
	To   int         `bun:"to_position"`
}

func NewLogPipeline(orgID valuer.UUID, createdBy string, postable *PostableLogPipeline) *LogPipeline {
	now := time.Now()

	name := postable.Name
	if postable.GenerateName {
		name = valuer.NewDisplayName(postable.DisplayName).GenerateName()
	}

	return &LogPipeline{
		Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable: types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
		UserAuditable: types.UserAuditable{CreatedBy: createdBy, UpdatedBy: createdBy},
		OrgID:         orgID,
		Name:          name,
		DisplayName:   postable.DisplayName,
		Description:   postable.Description,
		State:         StateDisabled,
		Filter:        postable.Filter,
		Spec:          postable.Spec,
	}
}

// NewUpdatedLogPipeline holds only the fields an update writes.
func NewUpdatedLogPipeline(orgID valuer.UUID, id valuer.UUID, updatedBy string, updatable *UpdatableLogPipeline) *LogPipeline {
	return &LogPipeline{
		Identifiable:  types.Identifiable{ID: id},
		TimeAuditable: types.TimeAuditable{UpdatedAt: time.Now()},
		UserAuditable: types.UserAuditable{UpdatedBy: updatedBy},
		OrgID:         orgID,
		DisplayName:   updatable.DisplayName,
		Description:   updatable.Description,
		Filter:        updatable.Filter,
		Spec:          updatable.Spec,
		State:         updatable.State,
	}
}

func NewErrLogPipelineStale(id valuer.UUID) error {
	return errors.Newf(errors.TypeAlreadyExists, ErrCodeLogPipelineStale, "log pipeline %s changed since it was read, read it again and retry", id.StringValue())
}

func NewErrLogPipelinePositionStale() error {
	return errors.Newf(errors.TypeAlreadyExists, ErrCodeLogPipelineStale, "log pipelines were reordered concurrently, read them again and retry")
}

// ToStanzaOperator returns the stanza operators of the pipeline, or nil when none of its
// operators is enabled. It compiles the pipeline whatever its state.
func (pipeline *LogPipeline) ToStanzaOperator() ([]StanzaOperator, error) {
	// This rejects keys with a / and CONTAINS of a number, which the collector accepts
	// through options baseplate has not released yet.
	if _, err := baseplate.Compile(pipeline.Filter, baseplate.TypedDynamic()); err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s", err.Error())
	}

	operators := []StanzaOperator{}
	for idx, operator := range pipeline.Spec.Operators {
		if operator.Enabled == nil || !*operator.Enabled {
			continue
		}

		spec, ok := operator.Config.Spec.(OperatorSpec)
		if !ok {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec: is not a %s spec", idx, operator.Config.Kind.StringValue())
		}

		// The position keeps the ids of operators of one kind apart.
		id := fmt.Sprintf("%s-%d-%s", pipeline.Name, idx, operator.Config.Kind.StringValue())
		compiled, err := spec.ToStanzaOperator(id)
		if err != nil {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].config.spec.%s", idx, err.Error())
		}

		operators = append(operators, compiled...)
	}

	if len(operators) == 0 {
		return nil, nil
	}

	for idx := 1; idx < len(operators); idx++ {
		operators[idx-1].setOutput(operators[idx].operatorID())
	}

	router := &RouterStanza{
		StanzaBase: StanzaBase{Type: "router", ID: routerOperatorID},
		Routes:     []StanzaRoute{{Output: operators[0].operatorID(), Filter: pipeline.Filter}},
		Default:    noopOperatorID,
	}
	// The noop is the router's default so that logs the filter skips are not dropped.
	noop := &StanzaBase{Type: noopOperatorID, ID: noopOperatorID}

	return append(append([]StanzaOperator{router}, operators...), noop), nil
}

// Apply returns the moves of the pipelines whose position changed. It expects
// every pipeline of the org, in order.
func (updatable *UpdatableLogPipelinePosition) Apply(pipelines []*LogPipeline) ([]*LogPipelineMove, error) {
	byID := make(map[valuer.UUID]*LogPipeline, len(pipelines))
	for _, pipeline := range pipelines {
		byID[pipeline.ID] = pipeline
	}

	moves := []*LogPipelineMove{}
	for position, id := range updatable.IDs {
		pipeline, ok := byID[id]
		if !ok {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "ids[%d]: no pipeline with id %q", position, id.StringValue())
		}
		delete(byID, id)

		if pipeline.Position != position {
			moves = append(moves, &LogPipelineMove{ID: id, From: pipeline.Position, To: position})
		}
	}

	for _, pipeline := range pipelines {
		if _, ok := byID[pipeline.ID]; ok {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "ids: must list every pipeline, %q is missing", pipeline.ID.StringValue())
		}
	}

	return moves, nil
}

func (postable *PostableLogPipeline) Validate() error {
	if postable.GenerateName && postable.Name != "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "name: must be empty when generateName is true")
	}
	if !postable.GenerateName {
		if err := validateName(postable.Name); err != nil {
			return err
		}
	}

	return validateContent(postable.DisplayName, postable.Filter, postable.Spec)
}

func (updatable *UpdatableLogPipeline) Validate() error {
	if err := validateContent(updatable.DisplayName, updatable.Filter, updatable.Spec); err != nil {
		return err
	}
	if err := updatable.State.Validate(); err != nil {
		return err
	}

	return validateUpdatedAt(updatable.UpdatedAt)
}

func (updatable *UpdatableLogPipelinePosition) Validate() error {
	if updatable.IDs == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "ids: is required")
	}

	seen := make(map[valuer.UUID]struct{}, len(updatable.IDs))
	for idx, id := range updatable.IDs {
		if _, ok := seen[id]; ok {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "ids[%d]: %q is listed more than once", idx, id.StringValue())
		}
		seen[id] = struct{}{}
	}

	return nil
}

func (spec LogPipelineSpec) Validate() error {
	if spec.Operators == nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators: is required")
	}

	seen := make(map[string]struct{}, len(spec.Operators))
	for idx, operator := range spec.Operators {
		if err := operator.validate(idx); err != nil {
			return err
		}
		if _, ok := seen[operator.Name]; ok && operator.Name != "" {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "spec.operators[%d].name: %q is used by another operator", idx, operator.Name)
		}
		seen[operator.Name] = struct{}{}
	}

	return nil
}

func validateContent(displayName string, filter string, spec LogPipelineSpec) error {
	if strings.TrimSpace(displayName) == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "displayName: is required")
	}
	if strings.TrimSpace(filter) == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: is required")
	}

	return spec.Validate()
}

func validateName(name string) error {
	if name == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "name: is required")
	}
	if errs := validation.IsDNS1123Label(name); len(errs) > 0 {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "name: %s", strings.Join(errs, "; "))
	}

	return nil
}

func validateUpdatedAt(updatedAt time.Time) error {
	if updatedAt.IsZero() {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "updatedAt: is required")
	}

	return nil
}
