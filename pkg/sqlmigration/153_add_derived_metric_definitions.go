package sqlmigration

import (
	"context"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlschema"
)

type addDerivedMetricDefinitions struct {
	sqlschema sqlschema.SQLSchema
}

func NewAddDerivedMetricDefinitionsFactory(sqlschema sqlschema.SQLSchema) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_derived_metric_definitions"), func(_ context.Context, _ factory.ProviderSettings, _ Config) (SQLMigration, error) {
		return &addDerivedMetricDefinitions{sqlschema: sqlschema}, nil
	})
}

func (migration *addDerivedMetricDefinitions) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addDerivedMetricDefinitions) Up(ctx context.Context, db *bun.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}

	defer func() {
		_ = tx.Rollback()
	}()

	sqls := [][]byte{}

	tableSQLs := migration.sqlschema.Operator().CreateTable(&sqlschema.Table{
		Name: "derived_metric_definition",
		Columns: []*sqlschema.Column{
			{Name: "id", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "org_id", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "name", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "description", DataType: sqlschema.DataTypeText, Nullable: false, Default: "''"},
			{Name: "unit", DataType: sqlschema.DataTypeText, Nullable: false, Default: "''"},
			{Name: "signal", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "filter", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "aggregation", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "labels", DataType: sqlschema.DataTypeText, Nullable: false, Default: "'[]'"},
			{Name: "resolved_labels", DataType: sqlschema.DataTypeText, Nullable: false, Default: "'[]'"},
			{Name: "filter_program", DataType: sqlschema.DataTypeText, Nullable: false, Default: "''"},
			{Name: "value_program", DataType: sqlschema.DataTypeText, Nullable: false, Default: "''"},
			{Name: "created_at", DataType: sqlschema.DataTypeTimestamp, Nullable: false},
			{Name: "updated_at", DataType: sqlschema.DataTypeTimestamp, Nullable: false},
			{Name: "created_by", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "updated_by", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "deleted_at", DataType: sqlschema.DataTypeTimestamp, Nullable: true},
		},
		PrimaryKeyConstraint: &sqlschema.PrimaryKeyConstraint{
			ColumnNames: []sqlschema.ColumnName{"id"},
		},
		ForeignKeyConstraints: []*sqlschema.ForeignKeyConstraint{
			{
				ReferencingColumnName: sqlschema.ColumnName("org_id"),
				ReferencedTableName:   sqlschema.TableName("organizations"),
				ReferencedColumnName:  sqlschema.ColumnName("id"),
			},
		},
	})
	sqls = append(sqls, tableSQLs...)

	indexSQLs := migration.sqlschema.Operator().CreateIndex(&sqlschema.UniqueIndex{
		TableName:   "derived_metric_definition",
		ColumnNames: []sqlschema.ColumnName{"org_id", "name"},
	})
	sqls = append(sqls, indexSQLs...)

	for _, sql := range sqls {
		if _, err := tx.ExecContext(ctx, string(sql)); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (migration *addDerivedMetricDefinitions) Down(context.Context, *bun.DB) error {
	return nil
}
