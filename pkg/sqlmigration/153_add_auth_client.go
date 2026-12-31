package sqlmigration

import (
	"context"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
)

type addAuthClient struct {
	sqlstore  sqlstore.SQLStore
	sqlschema sqlschema.SQLSchema
}

func NewAddAuthClientFactory(sqlstore sqlstore.SQLStore, sqlschema sqlschema.SQLSchema) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_auth_client"), func(_ context.Context, _ factory.ProviderSettings, _ Config) (SQLMigration, error) {
		return &addAuthClient{sqlstore: sqlstore, sqlschema: sqlschema}, nil
	})
}

func (migration *addAuthClient) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addAuthClient) Up(ctx context.Context, db *bun.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	sqls := migration.sqlschema.Operator().CreateTable(&sqlschema.Table{
		Name: "auth_client",
		Columns: []*sqlschema.Column{
			{Name: "id", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "type", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "name", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "display_name", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "client_id", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "redirect_uris", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "grant_types", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "consent_required", DataType: sqlschema.DataTypeBoolean, Nullable: false},
			{Name: "enabled", DataType: sqlschema.DataTypeBoolean, Nullable: false},
			{Name: "org_id", DataType: sqlschema.DataTypeText, Nullable: false},
			{Name: "created_at", DataType: sqlschema.DataTypeTimestamp, Nullable: false},
			{Name: "updated_at", DataType: sqlschema.DataTypeTimestamp, Nullable: false},
		},
		PrimaryKeyConstraint: &sqlschema.PrimaryKeyConstraint{ColumnNames: []sqlschema.ColumnName{"id"}},
		ForeignKeyConstraints: []*sqlschema.ForeignKeyConstraint{
			{
				ReferencingColumnName: sqlschema.ColumnName("org_id"),
				ReferencedTableName:   sqlschema.TableName("organizations"),
				ReferencedColumnName:  sqlschema.ColumnName("id"),
			},
		},
	})

	for _, index := range []*sqlschema.UniqueIndex{
		{TableName: "auth_client", ColumnNames: []sqlschema.ColumnName{"org_id", "name"}},
		{TableName: "auth_client", ColumnNames: []sqlschema.ColumnName{"org_id", "client_id"}},
	} {
		sqls = append(sqls, migration.sqlschema.Operator().CreateIndex(index)...)
	}

	for _, sql := range sqls {
		if _, err := tx.ExecContext(ctx, string(sql)); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (migration *addAuthClient) Down(context.Context, *bun.DB) error {
	return nil
}
