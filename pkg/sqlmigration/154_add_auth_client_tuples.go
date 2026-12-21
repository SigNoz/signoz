package sqlmigration

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/oklog/ulid/v2"
	"github.com/uptrace/bun"
	"github.com/uptrace/bun/dialect"
	"github.com/uptrace/bun/migrate"
)

const (
	authClientMigrationSignozAdminRoleName     = "signoz-admin"
	authClientMigrationSignozEditorRoleName    = "signoz-editor"
	authClientMigrationSignozViewerRoleName    = "signoz-viewer"
	authClientMigrationSignozAnonymousRoleName = "signoz-anonymous"
	authClientMigrationManagedRoleType         = "managed"
)

var authClientMigrationManagedRoleNames = []string{
	authClientMigrationSignozAdminRoleName,
	authClientMigrationSignozEditorRoleName,
	authClientMigrationSignozViewerRoleName,
	authClientMigrationSignozAnonymousRoleName,
}

var authClientMigrationOrderedVerbs = []string{"create", "read", "update", "delete", "list", "assignee", "attach", "detach"}

// authClientMigrationManagedResourceBlocks is an ordered snapshot of the managed-role transactions migration 154 must restore.
var authClientMigrationManagedResourceBlocks = map[string][]authClientMigrationResourceBlock{
	authClientMigrationSignozAdminRoleName: {
		{resourceType: "role", kind: "role", verbs: []string{"attach", "detach"}},
		{resourceType: "user", kind: "user", verbs: []string{"attach", "detach"}},
		{resourceType: "serviceaccount", kind: "serviceaccount", verbs: []string{"attach", "detach"}},
		{resourceType: "metaresource", kind: "auth-domain", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "auth-client", verbs: []string{"read", "list", "create", "update", "delete"}},
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "cloud-integration-service", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "factor-api-key", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "factor-password", verbs: []string{"read", "create", "list"}},
		{resourceType: "metaresource", kind: "license", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "subscription", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "org-preference", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "organization", kind: "organization", verbs: []string{"read", "update"}},
		{resourceType: "metaresource", kind: "public-dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "role", kind: "role", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "serviceaccount", kind: "serviceaccount", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "session", verbs: []string{"read", "delete", "list"}},
		{resourceType: "user", kind: "user", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "ingestion-key", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "ingestion-limit", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list", "update"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "audit-logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "update", "delete", "list"}},
	},
	authClientMigrationSignozEditorRoleName: {
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "ingestion-key", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "ingestion-limit", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "list"}},
	},
	authClientMigrationSignozViewerRoleName: {
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "list"}},
	},
	authClientMigrationSignozAnonymousRoleName: {
		{resourceType: "metaresource", kind: "public-dashboard", verbs: []string{"read"}},
	},
}

type addAuthClientTuples struct {
	sqlstore sqlstore.SQLStore
}

func NewAddAuthClientTuplesFactory(sqlstore sqlstore.SQLStore) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_auth_client_tuples"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &addAuthClientTuples{sqlstore: sqlstore}, nil
	})
}

func (migration *addAuthClientTuples) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addAuthClientTuples) Up(ctx context.Context, db *bun.DB) error {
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

	tuples := []migrationTuple{
		{authClientMigrationSignozAdminRoleName, "metaresource", "auth-client", "create"},
		{authClientMigrationSignozAdminRoleName, "metaresource", "auth-client", "read"},
		{authClientMigrationSignozAdminRoleName, "metaresource", "auth-client", "update"},
		{authClientMigrationSignozAdminRoleName, "metaresource", "auth-client", "delete"},
		{authClientMigrationSignozAdminRoleName, "metaresource", "auth-client", "list"},
	}

	for _, orgID := range orgIDs {
		for _, tuple := range tuples {
			now := time.Now().UTC()
			tupleID := ulid.MustNew(ulid.Timestamp(now), ulid.DefaultEntropy()).String()
			objectID := "organization/" + orgID + "/" + tuple.objectName + "/*"
			roleSubject := "organization/" + orgID + "/role/" + tuple.roleName

			if isPG {
				user := "role:" + roleSubject + "#assignee"

				result, err := tx.ExecContext(ctx, `
					INSERT INTO tuple (store, object_type, object_id, relation, _user, user_type, ulid, inserted_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (store, object_type, object_id, relation, _user) DO NOTHING`,
					storeID, tuple.objectType, objectID, tuple.relation, user, "userset", tupleID, now,
				)
				if err != nil {
					return err
				}

				rowsAffected, err := result.RowsAffected()
				if err != nil {
					return err
				}

				if rowsAffected == 0 {
					continue
				}

				if _, err := tx.ExecContext(ctx, `
					INSERT INTO changelog (store, object_type, object_id, relation, _user, operation, ulid, inserted_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (store, ulid, object_type) DO NOTHING`,
					storeID, tuple.objectType, objectID, tuple.relation, user, 0, tupleID, now,
				); err != nil {
					return err
				}
			} else {
				result, err := tx.ExecContext(ctx, `
					INSERT INTO tuple (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation, user_type, ulid, inserted_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation) DO NOTHING`,
					storeID, tuple.objectType, objectID, tuple.relation, "role", roleSubject, "assignee", "userset", tupleID, now,
				)
				if err != nil {
					return err
				}

				rowsAffected, err := result.RowsAffected()
				if err != nil {
					return err
				}

				if rowsAffected == 0 {
					continue
				}

				if _, err := tx.ExecContext(ctx, `
					INSERT INTO changelog (store, object_type, object_id, relation, user_object_type, user_object_id, user_relation, operation, ulid, inserted_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (store, ulid, object_type) DO NOTHING`,
					storeID, tuple.objectType, objectID, tuple.relation, "role", roleSubject, "assignee", 0, tupleID, now,
				); err != nil {
					return err
				}
			}
		}
	}

	managedRoleGroups, err := newAuthClientMigrationManagedRoleGroups()
	if err != nil {
		return err
	}

	for _, orgID := range orgIDs {
		for roleName, data := range managedRoleGroups {
			if _, err := tx.NewUpdate().Model(new(roles)).Set("transaction_groups = ?", data).Where("org_id = ?", orgID).Where("type = ?", authClientMigrationManagedRoleType).Where("name = ?", roleName).Exec(ctx); err != nil {
				return err
			}
		}
	}

	return tx.Commit()
}

func (migration *addAuthClientTuples) Down(context.Context, *bun.DB) error {
	return nil
}

type authClientMigrationResourceBlock struct {
	resourceType string
	kind         string
	verbs        []string
}

type authClientMigrationResource struct {
	Type string `json:"type"`
	Kind string `json:"kind"`
}

type authClientMigrationObjectGroup struct {
	Resource  authClientMigrationResource `json:"resource"`
	Selectors []string                    `json:"selectors"`
}

type authClientMigrationTransactionGroup struct {
	Relation    string                         `json:"relation"`
	ObjectGroup authClientMigrationObjectGroup `json:"objectGroup"`
}

func newAuthClientMigrationManagedRoleGroups() (map[string]string, error) {
	managedRoleGroups := make(map[string]string, len(authClientMigrationManagedRoleNames))

	for _, roleName := range authClientMigrationManagedRoleNames {
		groups := make([]authClientMigrationTransactionGroup, 0)

		for _, verb := range authClientMigrationOrderedVerbs {
			objectGroups := make([]authClientMigrationObjectGroup, 0)
			indexes := make(map[authClientMigrationResource]int)

			for _, block := range authClientMigrationManagedResourceBlocks[roleName] {
				resource := authClientMigrationResource{Type: block.resourceType, Kind: block.kind}
				for _, blockVerb := range block.verbs {
					if blockVerb != verb {
						continue
					}

					if index, ok := indexes[resource]; ok {
						objectGroups[index].Selectors = append(objectGroups[index].Selectors, "*")
						continue
					}

					indexes[resource] = len(objectGroups)
					objectGroups = append(objectGroups, authClientMigrationObjectGroup{Resource: resource, Selectors: []string{"*"}})
				}
			}

			for _, objectGroup := range objectGroups {
				groups = append(groups, authClientMigrationTransactionGroup{Relation: verb, ObjectGroup: objectGroup})
			}
		}

		data, err := json.Marshal(groups)
		if err != nil {
			return nil, err
		}

		managedRoleGroups[roleName] = string(data)
	}

	return managedRoleGroups, nil
}
