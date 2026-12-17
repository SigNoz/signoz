package logspipelinetypes

import (
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"k8s.io/apimachinery/pkg/util/validation"
)

var (
	ErrCodeLogsPipelineInvalidInput = errors.MustNewCode("logs_pipeline_invalid_input")
)

// reservedNames are path segments next to /api/v2/logs/pipelines/{name}.
var reservedNames = []string{"order", "preview"}

type Pipeline struct {
	types.Identifiable
	types.TimeAuditable
	types.UserAuditable
	OrgID       valuer.UUID  `json:"-"`
	Name        string       `json:"name" required:"true" description:"The machine name of the pipeline, a DNS-1123 label unique within the organization."`
	DisplayName string       `json:"displayName" required:"true" description:"The name shown to people."`
	State       State        `json:"state" required:"true" description:"Only an enabled pipeline runs on collectors."`
	Filter      string       `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec        PipelineSpec `json:"spec" required:"true" description:"What the pipeline does to the logs it selects."`
}

type PipelineSpec struct {
	Description string     `json:"description" description:"What the pipeline is for."`
	Operators   []Operator `json:"operators" required:"true" nullable:"false" description:"The operators, in the order they run. Can be empty."`
}

type GettablePipeline struct {
	Pipeline
	Warnings []Warning `json:"warnings" required:"true" nullable:"false" description:"Problems that do not stop the pipeline from being saved."`
}

type Warning struct {
	Field   string `json:"field" required:"true" description:"The path of the field the warning is about, for example spec.operators[0].name."`
	Message string `json:"message" required:"true" description:"What is wrong with the field."`
}

type GettablePipelines struct {
	Pipelines []*GettablePipeline `json:"pipelines" required:"true" nullable:"false" description:"The pipelines, in the order they run."`
	OrderHash string              `json:"orderHash" required:"true" description:"Identifies the current order. Send it back when reordering."`
	Sync      SyncSummary         `json:"sync" required:"true" description:"Whether the connected collectors run the saved pipelines."`
}

type PostablePipeline struct {
	Name         string       `json:"name" description:"The machine name of the pipeline, a DNS-1123 label (lowercase letters, digits and hyphens, at most 63 characters) unique within the organization. The names order and preview are reserved. Required unless generateName is true, in which case it must be empty."`
	GenerateName bool         `json:"generateName" description:"When true the server derives name from displayName and appends a random suffix. Defaults to false."`
	DisplayName  string       `json:"displayName" required:"true" description:"The name shown to people."`
	Filter       string       `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec         PipelineSpec `json:"spec" required:"true" description:"What the pipeline does to the logs it selects."`
	AfterName    string       `json:"afterName" description:"The name of the pipeline to place the new one after. Defaults to the last one."`
}

type UpdatablePipeline struct {
	Name        string       `json:"name" description:"The new machine name. It can change only while the pipeline is disabled. Leave it out to keep the current name."`
	DisplayName string       `json:"displayName" required:"true" description:"The name shown to people."`
	Filter      string       `json:"filter" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec        PipelineSpec `json:"spec" required:"true" description:"The full replacement spec. Fields left out are reset, not preserved."`
	UpdatedAt   time.Time    `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type UpdatablePipelineState struct {
	State     State     `json:"state" required:"true" description:"The state to move the pipeline to. Set a deleted pipeline to disabled to restore it."`
	UpdatedAt time.Time `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type UpdatablePipelineOrder struct {
	Names     []string `json:"names" required:"true" nullable:"false" description:"The names of all the pipelines that are not deleted, in the order they should run."`
	OrderHash string   `json:"orderHash" required:"true" description:"The orderHash of the list this change is based on. The request is rejected if the order changed since."`
}

type ListPipelinesParams struct {
	State State `query:"state" description:"Returns only the pipelines in this state. Defaults to every pipeline that is not deleted."`
}

type DeletePipelineParams struct {
	UpdatedAt time.Time `query:"updatedAt" required:"true" description:"The updatedAt of the pipeline to delete. The request is rejected if the pipeline changed since."`
}

func (postable *PostablePipeline) Validate() error {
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

func (updatable *UpdatablePipeline) Validate() error {
	if updatable.Name != "" {
		if err := validateName(updatable.Name); err != nil {
			return err
		}
	}
	if err := validateContent(updatable.DisplayName, updatable.Filter, updatable.Spec); err != nil {
		return err
	}

	return validateUpdatedAt(updatable.UpdatedAt)
}

func (updatable *UpdatablePipelineState) Validate() error {
	if err := updatable.State.Validate(); err != nil {
		return err
	}

	return validateUpdatedAt(updatable.UpdatedAt)
}

func (updatable *UpdatablePipelineOrder) Validate() error {
	if updatable.Names == nil {
		return newInvalidInputf("names: is required")
	}

	seen := make(map[string]struct{}, len(updatable.Names))
	for idx, name := range updatable.Names {
		if _, ok := seen[name]; ok {
			return newInvalidInputf("names[%d]: %q is listed more than once", idx, name)
		}
		seen[name] = struct{}{}
	}

	if updatable.OrderHash == "" {
		return newInvalidInputf("orderHash: is required")
	}

	return nil
}

func (params *ListPipelinesParams) Validate() error {
	if params.State.IsZero() {
		return nil
	}

	return params.State.Validate()
}

func (params *DeletePipelineParams) Validate() error {
	return validateUpdatedAt(params.UpdatedAt)
}

func (spec PipelineSpec) Validate() error {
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

func validateContent(displayName string, filter string, spec PipelineSpec) error {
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
	if slices.Contains(reservedNames, name) {
		return newInvalidInputf("name: %q is reserved", name)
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
	return errors.NewInvalidInputf(ErrCodeLogsPipelineInvalidInput, format, args...)
}
