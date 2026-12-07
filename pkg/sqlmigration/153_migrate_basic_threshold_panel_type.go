package sqlmigration

import (
	"context"
	"encoding/json"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
)

type migrateBasicThresholdPanelType struct{}

func NewMigrateBasicThresholdPanelTypeFactory() factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("migrate_basic_threshold_panel_type"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &migrateBasicThresholdPanelType{}, nil
	})
}

func (migration *migrateBasicThresholdPanelType) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

// Up sets panelType to graph on every rule with a basic threshold, which ran
// as graph whatever panelType it stored. A row that does not decode is left as is.
func (migration *migrateBasicThresholdPanelType) Up(ctx context.Context, db *bun.DB) error {
	type ruleRow struct {
		bun.BaseModel `bun:"table:rule"`

		ID   string `bun:"id,pk"`
		Data string `bun:"data"`
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	rules := make([]*ruleRow, 0)
	if err := tx.NewSelect().Model(&rules).Scan(ctx); err != nil {
		return err
	}

	for _, rule := range rules {
		var data map[string]any
		if err := json.Unmarshal([]byte(rule.Data), &data); err != nil {
			continue
		}
		condition, _ := data["condition"].(map[string]any)
		thresholds, _ := condition["thresholds"].(map[string]any)
		compositeQuery, _ := condition["compositeQuery"].(map[string]any)
		if thresholds["kind"] != "basic" || compositeQuery == nil || compositeQuery["panelType"] == "graph" {
			continue
		}

		compositeQuery["panelType"] = "graph"
		updated, err := marshalUnescaped(data)
		if err != nil {
			return err
		}
		if _, err := tx.NewUpdate().Table("rule").Set("data = ?", string(updated)).Where("id = ?", rule.ID).Exec(ctx); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (migration *migrateBasicThresholdPanelType) Down(context.Context, *bun.DB) error {
	return nil
}
