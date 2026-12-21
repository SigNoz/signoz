package implderivedmetric

import (
	"context"
	"encoding/json"
	"sync"
	"time"

	"github.com/SigNoz/signoz/pkg/analytics"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/exprcompiler"
	"github.com/SigNoz/signoz/pkg/querier"
	"github.com/SigNoz/signoz/pkg/query-service/agentConf"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/types/opamptypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store         derivedmetrictypes.Store
	compiler      *exprcompiler.Compiler
	metadataStore telemetrytypes.MetadataStore
	querier       querier.Querier
	analytics     analytics.Analytics
	licensing     licensing.Licensing
	// versionMutex keeps two changes from taking the same version number.
	versionMutex sync.Mutex
	pushes       pushScheduler
}

func NewModule(sqlStore sqlstore.SQLStore, licensing licensing.Licensing, metadataStore telemetrytypes.MetadataStore, querier querier.Querier, analytics analytics.Analytics) derivedmetric.Module {
	return &module{
		store:         NewStore(sqlStore),
		compiler:      exprcompiler.New(metadataStore),
		metadataStore: metadataStore,
		querier:       querier,
		analytics:     analytics,
		licensing:     licensing,
	}
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, creator valuer.UUID, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	if err := module.checkNameFree(ctx, orgID, postable.Name); err != nil {
		return nil, err
	}

	filterProgram, err := module.compiler.CompileFilter(ctx, orgID, postable.Signal, postable.Filter.Expression)
	if err != nil {
		return nil, err
	}
	valueProgram, err := module.compileValue(ctx, orgID, postable.Signal, postable.Aggregation)
	if err != nil {
		return nil, err
	}
	resolvedLabels, err := module.compiler.ResolveLabels(ctx, orgID, postable.Signal, postable.Labels)
	if err != nil {
		return nil, err
	}

	combinations, err := module.countCombinations(ctx, orgID, postable.Signal, *postable.Filter, resolvedLabels)
	if err != nil {
		return nil, err
	}
	if err := derivedmetrictypes.ErrIfTooManyCombinations(combinations); err != nil {
		return nil, err
	}

	definition, err := postable.ToDefinition(orgID, createdBy, filterProgram, valueProgram, resolvedLabels)
	if err != nil {
		return nil, err
	}

	if err := module.store.Create(ctx, definition); err != nil {
		return nil, err
	}
	if err := module.startVersion(ctx, orgID, creator); err != nil {
		return nil, err
	}

	module.analytics.TrackUser(ctx, orgID.String(), creator.String(), "Derived Metric Created", definition.ToStats())
	return definition, nil
}

func (module *module) Preview(ctx context.Context, orgID valuer.UUID, preview *derivedmetrictypes.PostablePreview) (*derivedmetrictypes.GettablePreview, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}

	labels, err := module.compiler.ResolveLabels(ctx, orgID, preview.Signal, preview.Labels)
	if err != nil {
		return nil, err
	}
	combinations, err := module.countCombinations(ctx, orgID, preview.Signal, *preview.Filter, labels)
	if err != nil {
		return nil, err
	}
	return derivedmetrictypes.NewGettablePreview(combinations), nil
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	return module.store.Get(ctx, orgID, id)
}

func (module *module) List(ctx context.Context, orgID valuer.UUID, params *derivedmetrictypes.ListDefinitionsParams) (*derivedmetrictypes.ListableDefinitions, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}

	definitions, total, err := module.store.List(ctx, orgID, params)
	if err != nil {
		return nil, err
	}

	version, err := agentConf.GetLatestVersion(ctx, orgID, opamptypes.ElementTypeDerivedMetrics)
	if err != nil && !errors.Ast(err, errors.TypeNotFound) {
		return nil, err
	}
	var deployment *derivedmetrictypes.Deployment
	if version != nil {
		deployment = derivedmetrictypes.NewDeployment(version)
	}

	return derivedmetrictypes.NewListableDefinitions(definitions, total, deployment), nil
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID, deletedBy string, deleter valuer.UUID) error {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return err
	}
	definition, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return err
	}
	if err := definition.MarkDeleted(deletedBy); err != nil {
		return err
	}

	if err := module.store.Update(ctx, definition); err != nil {
		return err
	}
	return module.startVersion(ctx, orgID, deleter)
}

// GetByNames needs no license, so metrics created under a lapsed license still
// show as derived.
func (module *module) GetByNames(ctx context.Context, orgID valuer.UUID, names []string) (map[string]*derivedmetrictypes.Definition, error) {
	definitions, err := module.store.ListByNames(ctx, orgID, names)
	if err != nil {
		return nil, err
	}

	byName := make(map[string]*derivedmetrictypes.Definition, len(definitions))
	for _, definition := range definitions {
		byName[definition.Name] = definition
	}
	return byName, nil
}

func (module *module) AgentFeatureType() agentConf.AgentFeatureType {
	return derivedmetrictypes.AgentFeatureType
}

// RecommendAgentConfig needs no license, so collectors keep measuring metrics
// created under a lapsed license.
func (module *module) RecommendAgentConfig(orgID valuer.UUID, currentConfYaml []byte, _ *opamptypes.AgentConfigVersion) ([]byte, string, error) {
	definitions, err := module.store.ListActive(context.Background(), orgID)
	if err != nil {
		return nil, "", err
	}

	connectorConfig := derivedmetrictypes.NewConnectorConfig(definitions)
	updatedConf, err := connectorConfig.GenerateCollectorConfig(currentConfYaml)
	if err != nil {
		return nil, "", err
	}

	serialized, err := json.Marshal(connectorConfig)
	if err != nil {
		return nil, "", err
	}
	return updatedConf, string(serialized), nil
}

func (module *module) checkLicense(ctx context.Context, orgID valuer.UUID) error {
	if _, err := module.licensing.GetActive(ctx, orgID); err != nil {
		return errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "derived metrics require a valid license").WithAdditional(err.Error())
	}
	return nil
}

// checkNameFree refuses a name an ingested metric already has, so a definition
// never claims a metric it does not write.
func (module *module) checkNameFree(ctx context.Context, orgID valuer.UUID, name string) error {
	lastSeen, err := module.metadataStore.FetchLastSeenInfoMulti(ctx, orgID, name)
	if err != nil {
		return err
	}
	if lastSeen[name] != 0 {
		return errors.Newf(errors.TypeAlreadyExists, derivedmetrictypes.ErrCodeDerivedMetricAlreadyExists, "a metric named %q already exists", name)
	}
	return nil
}

func (module *module) countCombinations(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, filter qbtypes.Filter, qualifiedLabels []string) (uint64, error) {
	// With no labels the metric writes one series, whatever matches.
	if len(qualifiedLabels) == 0 {
		return 1, nil
	}

	request := derivedmetrictypes.NewCombinationsQuery(signal, filter, qualifiedLabels, time.Now())
	if err := request.Validate(); err != nil {
		return 0, err
	}
	response, err := module.querier.QueryRange(ctx, orgID, request)
	if err != nil {
		return 0, err
	}
	return derivedmetrictypes.ExtractCombinations(response)
}

// startVersion records the active definitions as a new version, pending until
// the push that follows sends it to collectors.
func (module *module) startVersion(ctx context.Context, orgID valuer.UUID, userID valuer.UUID) error {
	module.versionMutex.Lock()
	defer module.versionMutex.Unlock()

	definitions, err := module.store.ListActive(ctx, orgID)
	if err != nil {
		return err
	}

	ids := make([]string, len(definitions))
	for index, definition := range definitions {
		ids[index] = definition.ID.StringValue()
	}
	if _, err := agentConf.CreateNewVersion(ctx, orgID, userID, opamptypes.ElementTypeDerivedMetrics, ids); err != nil {
		return err
	}

	module.pushes.schedule()
	return nil
}

func (module *module) compileValue(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, aggregation derivedmetrictypes.Aggregation) (string, error) {
	attribute, ok := aggregation.ExtractAttribute()
	if !ok {
		return derivedmetrictypes.CountValueProgram, nil
	}
	return module.compiler.CompileValue(ctx, orgID, signal, attribute)
}
