package sqlmigration

import (
	"context"
	"database/sql"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"github.com/oklog/ulid/v2"
	"github.com/uptrace/bun"
	"github.com/uptrace/bun/dialect"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlstore"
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

type logPipelineRoleRow struct {
	bun.BaseModel `bun:"table:role"`

	ID                string  `bun:"id,pk"`
	TransactionGroups *string `bun:"transaction_groups"`
}

type logPipelineTransactionGroup struct {
	Relation    string `json:"relation"`
	ObjectGroup struct {
		Resource struct {
			Type string `json:"type"`
			Kind string `json:"kind"`
		} `json:"resource"`
		Selectors []string `json:"selectors"`
	} `json:"objectGroup"`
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

		if err := migration.updateCustomRoleTransactionGroups(ctx, tx, orgID); err != nil {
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

func (migration *migrateLogPipelineTuples) updateCustomRoleTransactionGroups(ctx context.Context, tx bun.Tx, orgID string) error {
	customRoles := make([]*logPipelineRoleRow, 0)
	if err := tx.NewSelect().Model(&customRoles).Column("id", "transaction_groups").Where("org_id = ?", orgID).Where("type = ?", "custom").Scan(ctx); err != nil {
		return err
	}

	for _, role := range customRoles {
		if role.TransactionGroups == nil || *role.TransactionGroups == "" {
			continue
		}

		data, changed, err := migration.renameTransactionGroups([]byte(*role.TransactionGroups))
		if err != nil {
			return err
		}

		if !changed {
			continue
		}

		if _, err := tx.NewUpdate().Model(new(logPipelineRoleRow)).Set("transaction_groups = ?", string(data)).Where("id = ?", role.ID).Exec(ctx); err != nil {
			return err
		}
	}

	return nil
}

// Telemetry selectors exist only in this JSON (their tuples hold a hash), so it is patched, never rebuilt from tuples.
func (migration *migrateLogPipelineTuples) renameTransactionGroups(data []byte) ([]byte, bool, error) {
	var rawGroups []json.RawMessage
	if err := json.Unmarshal(data, &rawGroups); err != nil {
		return nil, false, err
	}

	groups := make([]logPipelineTransactionGroup, len(rawGroups))
	targetIndexByRelation := make(map[string]int)
	for index, rawGroup := range rawGroups {
		if err := json.Unmarshal(rawGroup, &groups[index]); err != nil {
			return nil, false, err
		}

		resource := groups[index].ObjectGroup.Resource
		if resource.Type == "metaresource" && resource.Kind == "log-pipeline" {
			if _, ok := targetIndexByRelation[groups[index].Relation]; !ok {
				targetIndexByRelation[groups[index].Relation] = index
			}
		}
	}

	modified := make(map[int]bool)
	dropped := make(map[int]bool)
	for index := range groups {
		resource := groups[index].ObjectGroup.Resource
		if resource.Type != "metaresource" || resource.Kind != "pipeline" {
			continue
		}

		targetIndex, ok := targetIndexByRelation[groups[index].Relation]
		if !ok {
			groups[index].ObjectGroup.Resource.Kind = "log-pipeline"
			targetIndexByRelation[groups[index].Relation] = index
			modified[index] = true
			continue
		}

		for _, selector := range groups[index].ObjectGroup.Selectors {
			if !slices.Contains(groups[targetIndex].ObjectGroup.Selectors, selector) {
				groups[targetIndex].ObjectGroup.Selectors = append(groups[targetIndex].ObjectGroup.Selectors, selector)
			}
		}
		modified[targetIndex] = true
		dropped[index] = true
	}

	if len(modified) == 0 && len(dropped) == 0 {
		return data, false, nil
	}

	output := make([]json.RawMessage, 0, len(rawGroups))
	for index, rawGroup := range rawGroups {
		if dropped[index] {
			continue
		}

		if modified[index] {
			encoded, err := json.Marshal(groups[index])
			if err != nil {
				return nil, false, err
			}
			rawGroup = encoded
		}

		output = append(output, rawGroup)
	}

	encoded, err := json.Marshal(output)
	if err != nil {
		return nil, false, err
	}

	return encoded, true, nil
}
