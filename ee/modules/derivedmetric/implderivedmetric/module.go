package implderivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/exprcompiler"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store     derivedmetrictypes.Store
	compiler  *exprcompiler.Compiler
	licensing licensing.Licensing
}

func NewModule(sqlStore sqlstore.SQLStore, licensing licensing.Licensing, metadataStore telemetrytypes.MetadataStore) derivedmetric.Module {
	return &module{store: NewStore(sqlStore), compiler: exprcompiler.New(metadataStore), licensing: licensing}
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	definition := derivedmetrictypes.NewDefinition(orgID, postable, createdBy)

	filterProgram, err := module.compiler.CompileFilter(ctx, orgID, definition.Signal, definition.Filter.Expression)
	if err != nil {
		return nil, err
	}
	valueProgram, err := module.compileValue(ctx, orgID, definition)
	if err != nil {
		return nil, err
	}
	labels, err := module.compiler.ResolveLabels(ctx, orgID, definition.Signal, definition.Labels)
	if err != nil {
		return nil, err
	}
	if err := definition.SetRendering(filterProgram, valueProgram, labels); err != nil {
		return nil, err
	}

	if err := module.store.Create(ctx, definition); err != nil {
		return nil, err
	}
	return definition, nil
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, name string) (*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	return module.store.Get(ctx, orgID, name)
}

func (module *module) List(ctx context.Context, orgID valuer.UUID) ([]*derivedmetrictypes.Definition, error) {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return nil, err
	}
	return module.store.ListActive(ctx, orgID)
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, deletedBy string, name string) error {
	if err := module.checkLicense(ctx, orgID); err != nil {
		return err
	}
	definition, err := module.store.Get(ctx, orgID, name)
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

func (module *module) compileValue(ctx context.Context, orgID valuer.UUID, definition *derivedmetrictypes.Definition) (string, error) {
	switch spec := definition.Aggregation.Spec.(type) {
	case derivedmetrictypes.CountSpec:
		return derivedmetrictypes.CountValueProgram, nil
	case derivedmetrictypes.SumSpec:
		return module.compiler.CompileValue(ctx, orgID, definition.Signal, spec.Attribute)
	case derivedmetrictypes.HistogramSpec:
		return module.compiler.CompileValue(ctx, orgID, definition.Signal, spec.Attribute)
	}
	return "", errors.NewInternalf(errors.CodeInternal, "derived metric %q has an aggregation spec of type %T", definition.Name, definition.Aggregation.Spec)
}
