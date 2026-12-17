package logpipelinetypes

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
	"k8s.io/apimachinery/pkg/util/validation"
)

var (
	ErrCodeLogPipelineInvalidInput = errors.MustNewCode("log_pipeline_invalid_input")
	ErrCodeLogPipelineNotFound     = errors.MustNewCode("log_pipeline_not_found")
	ErrCodeLogPipelineNameTaken    = errors.MustNewCode("log_pipeline_name_taken")
	ErrCodeLogPipelineStale        = errors.MustNewCode("log_pipeline_stale")
)

const (
	dns1123LabelMaxLen     = 63
	generatedNameSuffixLen = 8
)

type LogPipeline struct {
	bun.BaseModel `bun:"table:log_pipeline" json:"-"`

	types.Identifiable
	types.TimeAuditable
	types.UserAuditable
	OrgID       valuer.UUID     `json:"-" bun:"org_id,type:text,notnull"`
	Name        string          `json:"name" bun:"name,type:text,notnull" required:"true" description:"The machine name of the pipeline, a DNS-1123 label unique within the organization. Immutable after creation."`
	DisplayName string          `json:"displayName" bun:"display_name,type:text,notnull" required:"true" description:"The name shown to people."`
	State       State           `json:"state" bun:"state,type:text,notnull" required:"true" description:"Only an enabled pipeline runs on collectors."`
	Filter      string          `json:"filter" bun:"filter,type:text,notnull" required:"true" description:"The expression that selects the logs the pipeline processes."`
	Spec        LogPipelineSpec `json:"spec" bun:"data,type:text,notnull" required:"true" description:"What the pipeline does to the logs it selects."`
	// Position is 0..N-1 among the pipelines of the org.
	Position int `json:"-" bun:"position,notnull"`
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
	State     State     `json:"state" required:"true" description:"The state to move the pipeline to."`
	UpdatedAt time.Time `json:"updatedAt" required:"true" description:"The updatedAt of the pipeline this change is based on. The request is rejected if the pipeline changed since."`
}

type UpdatableLogPipelineOrder struct {
	IDs       []valuer.UUID `json:"ids" required:"true" nullable:"false" description:"The ids of all the pipelines, in the order they should run."`
	OrderHash string        `json:"orderHash" required:"true" description:"The orderHash of the list this change is based on. The request is rejected if the order changed since."`
}

type ListLogPipelinesParams struct {
	State State `query:"state" description:"Returns only the pipelines in this state. Defaults to every pipeline."`
}

func NewLogPipeline(orgID valuer.UUID, createdBy string, postable *PostableLogPipeline, position int) *LogPipeline {
	now := nextUpdatedAt(time.Time{})

	name := postable.Name
	if postable.GenerateName {
		name = generateName(postable.DisplayName)
	}

	return &LogPipeline{
		Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable: types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
		UserAuditable: types.UserAuditable{CreatedBy: createdBy, UpdatedBy: createdBy},
		OrgID:         orgID,
		Name:          name,
		DisplayName:   postable.DisplayName,
		State:         StateDisabled,
		Filter:        postable.Filter,
		Spec:          postable.Spec,
		Position:      position,
	}
}

func (pipeline *LogPipeline) Update(updatedBy string, updatable *UpdatableLogPipeline) error {
	if err := pipeline.checkUpdatedAt(updatable.UpdatedAt); err != nil {
		return err
	}

	pipeline.DisplayName = updatable.DisplayName
	pipeline.Filter = updatable.Filter
	pipeline.Spec = updatable.Spec
	pipeline.touch(updatedBy)
	return nil
}

func (pipeline *LogPipeline) Patch(updatedBy string, patchable *PatchableLogPipeline) error {
	if err := pipeline.checkUpdatedAt(patchable.UpdatedAt); err != nil {
		return err
	}

	pipeline.State = patchable.State
	pipeline.touch(updatedBy)
	return nil
}

// NewGettableLogPipeline takes the keys logs are known to have. Nil means they
// could not be looked up, which skips the warnings about filter keys.
func NewGettableLogPipeline(pipeline *LogPipeline, knownKeys map[string][]*telemetrytypes.TelemetryFieldKey) *GettableLogPipeline {
	warnings := []Warning{}
	if knownKeys != nil {
		warnings = append(warnings, newFilterWarnings(pipeline.Filter, knownKeys)...)
	}
	if len(pipeline.Spec.Operators) == 0 {
		warnings = append(warnings, Warning{Field: "spec.operators", Message: "the pipeline has no operators, so it does nothing"})
	}

	return &GettableLogPipeline{LogPipeline: *pipeline, Warnings: warnings}
}

func NewGettableLogPipelines(pipelines []*LogPipeline, orderHash string, sync SyncSummary, knownKeys map[string][]*telemetrytypes.TelemetryFieldKey) *GettableLogPipelines {
	gettables := make([]*GettableLogPipeline, len(pipelines))
	for idx, pipeline := range pipelines {
		gettables[idx] = NewGettableLogPipeline(pipeline, knownKeys)
	}

	return &GettableLogPipelines{Pipelines: gettables, OrderHash: orderHash, Sync: sync}
}

// NewOrderHash expects every pipeline of the org, in order.
func NewOrderHash(pipelines []*LogPipeline) string {
	hasher := sha256.New()
	for _, pipeline := range pipelines {
		hasher.Write([]byte(pipeline.ID.StringValue()))
	}

	return hex.EncodeToString(hasher.Sum(nil))
}

// Apply returns the pipelines whose position changed. It expects every pipeline
// of the org, in order.
func (updatable *UpdatableLogPipelineOrder) Apply(pipelines []*LogPipeline) ([]*LogPipeline, error) {
	if NewOrderHash(pipelines) != updatable.OrderHash {
		return nil, errors.New(errors.TypeAlreadyExists, ErrCodeLogPipelineStale, "the order of the pipelines changed since it was read, list them again and retry")
	}

	byID := make(map[valuer.UUID]*LogPipeline, len(pipelines))
	for _, pipeline := range pipelines {
		byID[pipeline.ID] = pipeline
	}

	moved := []*LogPipeline{}
	for position, id := range updatable.IDs {
		pipeline, ok := byID[id]
		if !ok {
			return nil, newInvalidInputf("ids[%d]: no pipeline with id %q", position, id.StringValue())
		}
		delete(byID, id)

		if pipeline.Position != position {
			pipeline.Position = position
			moved = append(moved, pipeline)
		}
	}
	for _, pipeline := range pipelines {
		if _, ok := byID[pipeline.ID]; ok {
			return nil, newInvalidInputf("ids: must list every pipeline, %q is missing", pipeline.ID.StringValue())
		}
	}

	return moved, nil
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

// Position expects every pipeline of the org, in order.
func (postable *PostableLogPipeline) Position(pipelines []*LogPipeline) (int, error) {
	if postable.AfterID.IsZero() {
		return len(pipelines), nil
	}

	for idx, pipeline := range pipelines {
		if pipeline.ID == postable.AfterID {
			return idx + 1, nil
		}
	}

	return 0, newInvalidInputf("afterId: no pipeline with id %q", postable.AfterID.StringValue())
}

func (updatable *UpdatableLogPipeline) Validate() error {
	if err := validateContent(updatable.DisplayName, updatable.Filter, updatable.Spec); err != nil {
		return err
	}

	return validateUpdatedAt(updatable.UpdatedAt)
}

func (patchable *PatchableLogPipeline) Validate() error {
	if err := patchable.State.Validate(); err != nil {
		return err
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

func (pipeline *LogPipeline) checkUpdatedAt(updatedAt time.Time) error {
	if !pipeline.UpdatedAt.Equal(updatedAt) {
		return errors.Newf(errors.TypeAlreadyExists, ErrCodeLogPipelineStale, "log pipeline %s changed since it was read, read it again and retry", pipeline.ID.StringValue())
	}

	return nil
}

func (pipeline *LogPipeline) touch(updatedBy string) {
	pipeline.UpdatedAt = nextUpdatedAt(pipeline.UpdatedAt)
	pipeline.UpdatedBy = updatedBy
}

// nextUpdatedAt is always after previous, so every write invalidates the
// updatedAt that was read before it. Postgres keeps microseconds.
func nextUpdatedAt(previous time.Time) time.Time {
	now := time.Now().UTC().Truncate(time.Microsecond)
	if !now.After(previous) {
		return previous.UTC().Add(time.Microsecond)
	}

	return now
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

// generateName follows savedviewtypes.generateSavedViewName.
func generateName(displayName string) string {
	suffixAlphabet := []byte("abcdefghijklmnopqrstuvwxyz0123456789")

	var b strings.Builder
	b.Grow(len(displayName))
	prevHyphen := false
	for _, r := range strings.ToLower(displayName) {
		switch {
		case (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'):
			b.WriteRune(r)
			prevHyphen = false
		case b.Len() > 0 && !prevHyphen:
			b.WriteByte('-')
			prevHyphen = true
		}
	}
	prefix := strings.TrimRight(b.String(), "-")

	suffix := make([]byte, generatedNameSuffixLen)
	if _, err := rand.Read(suffix); err != nil {
		panic(errors.WrapInternalf(err, errors.CodeInternal, "read random for log pipeline name suffix"))
	}
	for i := range suffix {
		suffix[i] = suffixAlphabet[int(suffix[i])%len(suffixAlphabet)]
	}

	maxPrefix := dns1123LabelMaxLen - 1 - generatedNameSuffixLen
	if len(prefix) > maxPrefix {
		prefix = strings.TrimRight(prefix[:maxPrefix], "-")
	}
	if prefix == "" {
		return string(suffix)
	}
	return prefix + "-" + string(suffix)
}

func newInvalidInputf(format string, args ...any) error {
	return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, format, args...)
}
