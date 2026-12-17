package logpipelinetypes

import (
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"k8s.io/apimachinery/pkg/util/validation"
)

var (
	ErrCodeLogPipelineInvalidInput = errors.MustNewCode("log_pipeline_invalid_input")
)

type LogPipeline struct {
	types.Identifiable
	types.TimeAuditable
	types.UserAuditable
	OrgID       valuer.UUID     `json:"-"`
	Name        string          `json:"name" required:"true" description:"The machine name of the pipeline, a DNS-1123 label unique within the organization. Immutable after creation."`
	DisplayName string          `json:"displayName" required:"true" description:"The name shown to people."`
	State       State           `json:"state" required:"true" description:"Only an enabled pipeline runs on collectors."`
	Filter      string          `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec        LogPipelineSpec `json:"spec" required:"true" description:"What the pipeline does to the logs it selects."`
}

type LogPipelineSpec struct {
	Description string     `json:"description" description:"What the pipeline is for."`
	Operators   []Operator `json:"operators" required:"true" nullable:"false" description:"The operators, in the order they run. Can be empty."`
}

type GettableLogPipeline struct {
	LogPipeline
	Warnings []Warning `json:"warnings" required:"true" nullable:"false" description:"Problems that do not stop the pipeline from being saved."`
}

type Warning struct {
	Field   string `json:"field" required:"true" description:"The path of the field the warning is about, for example spec.operators[0].name."`
	Message string `json:"message" required:"true" description:"What is wrong with the field."`
}

type GettableLogPipelines struct {
	Pipelines []*GettableLogPipeline `json:"pipelines" required:"true" nullable:"false" description:"The pipelines, in the order they run."`
	OrderHash string                 `json:"orderHash" required:"true" description:"Identifies the current order. Send it back when reordering."`
	Sync      SyncSummary            `json:"sync" required:"true" description:"Whether the connected collectors run the saved pipelines."`
}

type PostableLogPipeline struct {
	Name         string          `json:"name" description:"The machine name of the pipeline, a DNS-1123 label (lowercase letters, digits and hyphens, at most 63 characters) unique within the organization. Immutable after creation. Required unless generateName is true, in which case it must be empty."`
	GenerateName bool            `json:"generateName" description:"When true the server derives name from displayName and appends a random suffix. Defaults to false."`
	DisplayName  string          `json:"displayName" required:"true" description:"The name shown to people."`
	Filter       string          `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec         LogPipelineSpec `json:"spec" required:"true" description:"What the pipeline does to the logs it selects."`
	AfterID      valuer.UUID     `json:"afterId" description:"The id of the pipeline to place the new one after. Defaults to the last one."`
}

type UpdatableLogPipeline struct {
	DisplayName string          `json:"displayName" required:"true" description:"The name shown to people."`
	Filter      string          `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec        LogPipelineSpec `json:"spec" required:"true" description:"The full replacement spec. Fields left out are reset, not preserved."`
	UpdatedAt   time.Time       `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type PatchableLogPipeline struct {
	State     State     `json:"state" required:"true" description:"The state to move the pipeline to, enabled or disabled. Set a deleted pipeline to disabled to restore it."`
	UpdatedAt time.Time `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type UpdatableLogPipelineOrder struct {
	IDs       []valuer.UUID `json:"ids" required:"true" nullable:"false" description:"The ids of all the pipelines that are not deleted, in the order they should run."`
	OrderHash string        `json:"orderHash" required:"true" description:"The orderHash of the list this change is based on. The request is rejected if the order changed since."`
}

type ListLogPipelinesParams struct {
	State State `query:"state" description:"Returns only the pipelines in this state. Defaults to every pipeline that is not deleted."`
}

type DeleteLogPipelineParams struct {
	UpdatedAt time.Time `query:"updatedAt" required:"true" description:"The updatedAt of the pipeline to delete. The request is rejected if the pipeline changed since."`
}

func (postable *PostableLogPipeline) Validate() error {
	if postable.GenerateName && postable.Name != "" {
		return newInvalidInputf("name: must be empty when generateName is true")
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

	return validateUpdatedAt(updatable.UpdatedAt)
}

func (patchable *PatchableLogPipeline) Validate() error {
	if patchable.State != StateEnabled && patchable.State != StateDisabled {
		return newInvalidInputf("state: must be enabled or disabled, got %q", patchable.State.StringValue())
	}

	return validateUpdatedAt(patchable.UpdatedAt)
}

func (updatable *UpdatableLogPipelineOrder) Validate() error {
	if updatable.IDs == nil {
		return newInvalidInputf("ids: is required")
	}

	seen := make(map[valuer.UUID]struct{}, len(updatable.IDs))
	for idx, id := range updatable.IDs {
		if _, ok := seen[id]; ok {
			return newInvalidInputf("ids[%d]: %q is listed more than once", idx, id.StringValue())
		}
		seen[id] = struct{}{}
	}

	if updatable.OrderHash == "" {
		return newInvalidInputf("orderHash: is required")
	}

	return nil
}

func (params *ListLogPipelinesParams) Validate() error {
	if params.State.IsZero() {
		return nil
	}

	return params.State.Validate()
}

func (params *DeleteLogPipelineParams) Validate() error {
	return validateUpdatedAt(params.UpdatedAt)
}

func (spec LogPipelineSpec) Validate() error {
	if spec.Operators == nil {
		return newInvalidInputf("spec.operators: is required")
	}

	seen := make(map[string]struct{}, len(spec.Operators))
	for idx, operator := range spec.Operators {
		if err := operator.validate(idx); err != nil {
			return err
		}
		if _, ok := seen[operator.Name]; ok {
			return newInvalidInputf("spec.operators[%d].name: %q is used by another operator", idx, operator.Name)
		}
		seen[operator.Name] = struct{}{}
	}

	return nil
}

func validateContent(displayName string, filter string, spec LogPipelineSpec) error {
	if strings.TrimSpace(displayName) == "" {
		return newInvalidInputf("displayName: is required")
	}
	if strings.TrimSpace(filter) == "" {
		return newInvalidInputf("filter: is required")
	}

	return spec.Validate()
}

func validateName(name string) error {
	if name == "" {
		return newInvalidInputf("name: is required")
	}
	if errs := validation.IsDNS1123Label(name); len(errs) > 0 {
		return newInvalidInputf("name: %s", strings.Join(errs, "; "))
	}

	return nil
}

func validateUpdatedAt(updatedAt time.Time) error {
	if updatedAt.IsZero() {
		return newInvalidInputf("updatedAt: is required")
	}

	return nil
}

func newInvalidInputf(format string, args ...any) error {
	return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, format, args...)
}
