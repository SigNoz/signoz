package sqlmigration

import (
	"context"
	"database/sql"
	"encoding/json"
	"strings"
	"time"

	"github.com/oklog/ulid/v2"
	openfgav1 "github.com/openfga/api/proto/openfga/v1"
	"github.com/uptrace/bun"
	"github.com/uptrace/bun/dialect"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
)

type migrateLogPipelineTuples struct {
	sqlstore sqlstore.SQLStore
}

type logPipelineTupleRow struct {
	objectID       string
	relation       string
	user           string
	userObjectType string
	userObjectID   string
	userRelation   string
	userType       string
}

func NewMigrateLogPipelineTuplesFactory(sqlstore sqlstore.SQLStore) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("migrate_log_pipeline_tuples"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &migrateLogPipelineTuples{sqlstore: sqlstore}, nil
	})
}

func (migration *migrateLogPipelineTuples) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *migrateLogPipelineTuples) Up(ctx context.Context, db *bun.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var storeID string
	if err := tx.QueryRowContext(ctx, `SELECT id FROM store WHERE name = ? LIMIT 1`, "signoz").Scan(&storeID); err != nil {
		return err
	}

	var orgIDs []string
	if err := tx.NewSelect().Table("organizations").Column("id").Scan(ctx, &orgIDs); err != nil && err != sql.ErrNoRows {
		return err
	}

	isPG := migration.sqlstore.BunDB().Dialect().Name() == dialect.PG

	for _, orgID := range orgIDs {
		oldPrefix := "organization/" + orgID + "/pipeline/"
		newPrefix := "organization/" + orgID + "/log-pipeline/"

		tuples, err := migration.selectTuples(ctx, tx, isPG, storeID, oldPrefix)
		if err != nil {
			return err
		}

		for _, tuple := range tuples {
			newObjectID := newPrefix + strings.TrimPrefix(tuple.objectID, oldPrefix)
			if err := migration.insertTuple(ctx, tx, isPG, storeID, newObjectID, tuple); err != nil {
				return err
			}

			if err := migration.deleteTuple(ctx, tx, isPG, storeID, tuple); err != nil {
				return err
			}
		}

		if err := migration.updateCustomRoleTransactionGroups(ctx, tx, isPG, storeID, orgID); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (migration *migrateLogPipelineTuples) Down(context.Context, *bun.DB) error {
	return nil
}

func (migration *migrateLogPipelineTuples) selectTuples(ctx context.Context, tx bun.Tx, isPG bool, storeID string, prefix string) ([]logPipelineTupleRow, error) {
	query := `SELECT object_id, relation, user_object_type, user_object_id, user_relation, user_type FROM tuple WHERE store = ? AND object_type = ? AND object_id LIKE ?`
	if isPG {
		query = `SELECT object_id, relation, _user, user_type FROM tuple WHERE store = ? AND object_type = ? AND object_id LIKE ?`
	}

	rows, err := tx.QueryContext(ctx, query, storeID, "metaresource", prefix+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tuples []logPipelineTupleRow
	for rows.Next() {
		var tuple logPipelineTupleRow
		if isPG {
			err = rows.Scan(&tuple.objectID, &tuple.relation, &tuple.user, &tuple.userType)
		} else {
			err = rows.Scan(&tuple.objectID, &tuple.relation, &tuple.userObjectType, &tuple.userObjectID, &tuple.userRelation, &tuple.userType)
		}
		if err != nil {
			return nil, err
		}

		tuples = append(tuples, tuple)
	}

	return tuples, rows.Err()
}

func (migration *migrateLogPipelineTuples) insertTuple(ctx context.Context, tx bun.Tx, isPG bool, storeID string, objectID string, tuple logPipelineTupleRow) error {
	now := time.Now().UTC()
	tupleID := ulid.MustNew(ulid.Timestamp(now), ulid.DefaultEntropy()).String()

	var result sql.Result
	var err error
	if isPG {
		result, err = tx.ExecContext(ctx, `
			INSERT INTO tuple (store, object_type, object_id, relation, _user, user_type, ulid, inserted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (store, object_type, object_id, relation, _user) DO NOTHING`,
			storeID, "metaresource", objectID, tuple.relation, tuple.user, tuple.userType, tupleID, now,
		)
	} else {
		result, err = tx.ExecContext(ctx, `
			INSERT INTO tuple (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation, user_type, ulid, inserted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation) DO NOTHING`,
			storeID, "metaresource", objectID, tuple.relation, tuple.userObjectType, tuple.userObjectID, tuple.userRelation, tuple.userType, tupleID, now,
		)
	}
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return nil
	}

	return migration.insertChangelog(ctx, tx, isPG, storeID, objectID, tuple, 0, tupleID, now)
}

func (migration *migrateLogPipelineTuples) deleteTuple(ctx context.Context, tx bun.Tx, isPG bool, storeID string, tuple logPipelineTupleRow) error {
	var err error
	if isPG {
		_, err = tx.ExecContext(ctx, `DELETE FROM tuple WHERE store = ? AND object_type = ? AND object_id = ? AND relation = ? AND _user = ?`,
			storeID, "metaresource", tuple.objectID, tuple.relation, tuple.user,
		)
	} else {
		_, err = tx.ExecContext(ctx, `DELETE FROM tuple WHERE store = ? AND object_type = ? AND object_id = ? AND relation = ? AND user_object_type = ? AND user_object_id = ? AND user_relation = ?`,
			storeID, "metaresource", tuple.objectID, tuple.relation, tuple.userObjectType, tuple.userObjectID, tuple.userRelation,
		)
	}
	if err != nil {
		return err
	}

	now := time.Now().UTC()
	changelogID := ulid.MustNew(ulid.Timestamp(now), ulid.DefaultEntropy()).String()

	return migration.insertChangelog(ctx, tx, isPG, storeID, tuple.objectID, tuple, 1, changelogID, now)
}

func (migration *migrateLogPipelineTuples) insertChangelog(ctx context.Context, tx bun.Tx, isPG bool, storeID string, objectID string, tuple logPipelineTupleRow, operation int, changelogID string, now time.Time) error {
	var err error
	if isPG {
		_, err = tx.ExecContext(ctx, `
			INSERT INTO changelog (store, object_type, object_id, relation, _user, operation, ulid, inserted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (store, ulid, object_type) DO NOTHING`,
			storeID, "metaresource", objectID, tuple.relation, tuple.user, operation, changelogID, now,
		)
	} else {
		_, err = tx.ExecContext(ctx, `
			INSERT INTO changelog (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation, operation, ulid, inserted_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (store, ulid, object_type) DO NOTHING`,
			storeID, "metaresource", objectID, tuple.relation, tuple.userObjectType, tuple.userObjectID, tuple.userRelation, operation, changelogID, now,
		)
	}

	return err
}

func (migration *migrateLogPipelineTuples) updateCustomRoleTransactionGroups(ctx context.Context, tx bun.Tx, isPG bool, storeID string, orgID string) error {
	customRoles := make([]*roles, 0)
	if err := tx.NewSelect().Model(&customRoles).Column("id", "name").Where("org_id = ?", orgID).Where("type = ?", authtypes.RoleTypeCustom.StringValue()).Scan(ctx); err != nil {
		return err
	}

	for _, role := range customRoles {
		tuples, err := migration.readRoleTuples(ctx, tx, isPG, storeID, orgID, role.Name)
		if err != nil {
			return err
		}

		data, err := json.Marshal(authtypes.MustNewTransactionGroupsFromTuples(tuples))
		if err != nil {
			return err
		}

		if _, err := tx.NewUpdate().Model(new(roles)).Set("transaction_groups = ?", string(data)).Where("id = ?", role.ID).Exec(ctx); err != nil {
			return err
		}
	}

	return nil
}

func (migration *migrateLogPipelineTuples) readRoleTuples(ctx context.Context, tx bun.Tx, isPG bool, storeID string, orgID string, roleName string) ([]*openfgav1.TupleKey, error) {
	roleSubject := "organization/" + orgID + "/role/" + roleName

	var rows *sql.Rows
	var err error
	if isPG {
		rows, err = tx.QueryContext(ctx, `SELECT object_type, object_id, relation FROM tuple WHERE store = ? AND _user = ?`, storeID, "role:"+roleSubject+"#assignee")
	} else {
		rows, err = tx.QueryContext(ctx, `SELECT object_type, object_id, relation FROM tuple WHERE store = ? AND user_object_type = ? AND user_object_id = ? AND user_relation = ?`, storeID, "role", roleSubject, "assignee")
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	tuples := make([]*openfgav1.TupleKey, 0)
	for rows.Next() {
		var objectType, objectID, relation string
		if err := rows.Scan(&objectType, &objectID, &relation); err != nil {
			return nil, err
		}

		tuples = append(tuples, &openfgav1.TupleKey{Object: objectType + ":" + objectID, Relation: relation})
	}

	return tuples, rows.Err()
}
