package implderivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/analytics"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store         derivedmetrictypes.Store
	metadataStore telemetrytypes.MetadataStore
	analytics     analytics.Analytics
	licensing     licensing.Licensing
}

func NewModule(sqlStore sqlstore.SQLStore, licensing licensing.Licensing, metadataStore telemetrytypes.MetadataStore, analytics analytics.Analytics) derivedmetric.Module {
	return &module{store: NewStore(sqlStore), metadataStore: metadataStore, analytics: analytics, licensing: licensing}
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, creator valuer.UUID, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	if err := module.checkNameFree(ctx, orgID, postable.Name); err != nil {
		return nil, err
	}

	definition := postable.ToDefinition(orgID, createdBy)
	if err := module.store.Create(ctx, definition); err != nil {
		return nil, err
	}

	module.analytics.TrackUser(ctx, orgID.String(), creator.String(), "Derived Metric Created", definition.ToStats())
	return definition, nil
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
	return derivedmetrictypes.NewListableDefinitions(definitions, total), nil
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID, deletedBy string) error {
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
	return module.store.Update(ctx, definition)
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
