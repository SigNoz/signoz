package sqlmigration

import (
	"context"
	"time"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type storableAuditQuickFilter struct {
	bun.BaseModel `bun:"table:quick_filter"`

	ID        valuer.UUID `bun:"id,pk,type:text"`
	OrgID     string      `bun:"org_id,type:text,notnull"`
	Filter    string      `bun:"filter,type:text,notnull"`
	Source    string      `bun:"source,type:text,notnull"`
	CreatedAt time.Time   `bun:"created_at"`
	UpdatedAt time.Time   `bun:"updated_at"`
}

type addAuditQuickFilters struct{}

func NewAddAuditQuickFiltersFactory() factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_audit_quick_filters"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &addAuditQuickFilters{}, nil
	})
}

func (migration *addAuditQuickFilters) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addAuditQuickFilters) Up(ctx context.Context, db *bun.DB) error {
	filters := []telemetryFieldKeyOutput{
		{Name: "signoz.audit.outcome", FieldContext: "attribute", FieldDataType: "string"},
		{Name: "signoz.audit.verb", FieldContext: "attribute", FieldDataType: "string"},
		{Name: "signoz.resource.kind", FieldContext: "resource", FieldDataType: "string"},
		{Name: "signoz.principal.email", FieldContext: "attribute", FieldDataType: "string"},
		{Name: "signoz.principal.type", FieldContext: "attribute", FieldDataType: "string"},
	}

	filterJSON, err := marshalUnescaped(filters)
	if err != nil {
		return err
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var orgIDs []string
	if err := tx.NewSelect().Table("organizations").Column("id").Scan(ctx, &orgIDs); err != nil {
		return err
	}

	if len(orgIDs) == 0 {
		return tx.Commit()
	}

	now := time.Now()
	rows := make([]*storableAuditQuickFilter, 0, len(orgIDs))
	for _, orgID := range orgIDs {
		rows = append(rows, &storableAuditQuickFilter{
			ID:        valuer.GenerateUUID(),
			OrgID:     orgID,
			Filter:    string(filterJSON),
			Source:    "audit",
			CreatedAt: now,
			UpdatedAt: now,
		})
	}

	if _, err := tx.NewInsert().Model(&rows).On("CONFLICT (org_id, source) DO NOTHING").Exec(ctx); err != nil {
		return err
	}

	return tx.Commit()
}

func (migration *addAuditQuickFilters) Down(context.Context, *bun.DB) error {
	return nil
}
