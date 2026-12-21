package implderivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/query-service/agentConf"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/types/opamptypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var errUnsupported = errors.New(errors.TypeUnsupported, derivedmetrictypes.ErrCodeDerivedMetricUnsupported, "derived metrics are an enterprise feature")

type module struct{}

func NewModule() derivedmetric.Module {
	return &module{}
}

func (module *module) Create(_ context.Context, _ valuer.UUID, _ string, _ valuer.UUID, _ *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error) {
	return nil, errUnsupported
}

func (module *module) Preview(_ context.Context, _ valuer.UUID, _ *derivedmetrictypes.PostablePreview) (*derivedmetrictypes.GettablePreview, error) {
	return nil, errUnsupported
}

func (module *module) Get(_ context.Context, _ valuer.UUID, _ valuer.UUID) (*derivedmetrictypes.Definition, error) {
	return nil, errUnsupported
}

func (module *module) List(_ context.Context, _ valuer.UUID, _ *derivedmetrictypes.ListDefinitionsParams) (*derivedmetrictypes.ListableDefinitions, error) {
	return nil, errUnsupported
}

func (module *module) Delete(_ context.Context, _ valuer.UUID, _ valuer.UUID, _ string, _ valuer.UUID) error {
	return errUnsupported
}

// GetByNames finds nothing: community stores no definitions, so no metric is
// derived.
func (module *module) GetByNames(_ context.Context, _ valuer.UUID, _ []string) (map[string]*derivedmetrictypes.Definition, error) {
	return map[string]*derivedmetrictypes.Definition{}, nil
}

func (module *module) AgentFeatureType() agentConf.AgentFeatureType {
	return derivedmetrictypes.AgentFeatureType
}

// RecommendAgentConfig leaves the config as it is: community has no definitions
// to send.
func (module *module) RecommendAgentConfig(_ valuer.UUID, currentConfYaml []byte, _ *opamptypes.AgentConfigVersion) ([]byte, string, error) {
	return currentConfYaml, "", nil
}
