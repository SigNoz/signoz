package sqlmigration

import (
	"context"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
)

type addAuthClientIDToAuthToken struct {
	sqlstore  sqlstore.SQLStore
	sqlschema sqlschema.SQLSchema
}

func NewAddAuthClientIDToAuthTokenFactory(sqlstore sqlstore.SQLStore, sqlschema sqlschema.SQLSchema) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_auth_token_auth_client_id"), func(_ context.Context, _ factory.ProviderSettings, _ Config) (SQLMigration, error) {
		return &addAuthClientIDToAuthToken{sqlstore: sqlstore, sqlschema: sqlschema}, nil
	})
}

func (migration *addAuthClientIDToAuthToken) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addAuthClientIDToAuthToken) Up(ctx context.Context, db *bun.DB) error {
	table, uniqueConstraints, err := migration.sqlschema.GetTable(ctx, sqlschema.TableName("auth_token"))
	if err != nil {
		return err
	}

	indices, err := migration.sqlschema.GetIndices(ctx, sqlschema.TableName("auth_token"))
	if err != nil {
		return err
	}

	if err := migration.sqlschema.ToggleFKEnforcement(ctx, db, false); err != nil {
		return err
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	sqls := migration.sqlschema.Operator().AddColumn(table, uniqueConstraints, &sqlschema.Column{
		Name:     sqlschema.ColumnName("auth_client_id"),
		DataType: sqlschema.DataTypeText,
		Nullable: true,
	}, nil)

	sqls = append(sqls, migration.sqlschema.Operator().CreateConstraint(table, uniqueConstraints, &sqlschema.ForeignKeyConstraint{
		ReferencingColumnName: sqlschema.ColumnName("auth_client_id"),
		ReferencedTableName:   sqlschema.TableName("auth_client"),
		ReferencedColumnName:  sqlschema.ColumnName("id"),
	})...)

	// SQLite recreates the table to add the foreign key, which drops its indices.
	for _, index := range indices {
		sqls = append(sqls, migration.sqlschema.Operator().CreateIndex(index)...)
	}

	for _, sql := range sqls {
		if _, err := tx.ExecContext(ctx, string(sql)); err != nil {
			return err
		}
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	return migration.sqlschema.ToggleFKEnforcement(ctx, db, true)
}

func (migration *addAuthClientIDToAuthToken) Down(context.Context, *bun.DB) error {
	return nil
}
