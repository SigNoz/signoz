package implderivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store     derivedmetrictypes.Store
	licensing licensing.Licensing
}

func NewModule(sqlStore sqlstore.SQLStore, licensing licensing.Licensing) derivedmetric.Module {
	return &module{store: NewStore(sqlStore), licensing: licensing}
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}

	definition := postable.ToDefinition(orgID, createdBy)
	if err := module.store.Create(ctx, definition); err != nil {
		return nil, err
	}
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
	if err := params.Validate(); err != nil {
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

func (module *module) checkLicense(ctx context.Context, orgID valuer.UUID) error {
	if _, err := module.licensing.GetActive(ctx, orgID); err != nil {
		return errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "derived metrics require a valid license").WithAdditional(err.Error())
	}
	return nil
}
