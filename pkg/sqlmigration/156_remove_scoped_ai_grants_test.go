package sqlmigration_test

import (
	"database/sql"
	"encoding/json"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/uptrace/bun"
	"github.com/uptrace/bun/dialect/sqlitedialect"
	_ "modernc.org/sqlite"
)

func TestRemoveScopedAIGrants(t *testing.T) {
	ctx := t.Context()
	conn, err := sql.Open("sqlite", ":memory:")
	require.NoError(t, err)
	conn.SetMaxOpenConns(1)
	db := bun.NewDB(conn, sqlitedialect.New())
	t.Cleanup(func() { require.NoError(t, db.Close()) })

	exec := func(query string, args ...any) {
		t.Helper()
		_, err := db.ExecContext(ctx, query, args...)
		require.NoError(t, err)
	}
	exec("CREATE TABLE role (id TEXT PRIMARY KEY, org_id TEXT, transaction_groups TEXT)")
	exec("CREATE TABLE store (id TEXT, name TEXT, deleted_at TIMESTAMP)")
	exec("INSERT INTO store VALUES ('active', 'signoz', NULL), ('other', 'other', NULL)")

	orgID := valuer.GenerateUUID()
	mixed := `[
		{"relation":"read","objectGroup":{"resource":{"type":"telemetryresource","kind":"traces"},"selectors":["builder_ai_query/resource.service.name/agent","builder_ai_query/*","builder_query/resource.service.name/agent"]}},
		{"relation":"read","objectGroup":{"resource":{"type":"telemetryresource","kind":"logs"},"selectors":["*"]}}
	]`
	onlyScoped := `[{"relation":"read","objectGroup":{"resource":{"type":"telemetryresource","kind":"traces"},"selectors":["builder_ai_query/signoz.workspace.key.id/*"]}}]`
	exec("INSERT INTO role VALUES ('mixed', ?, ?), ('scoped', ?, ?)", orgID.StringValue(), mixed, orgID.StringValue(), onlyScoped)

	var roles []authtypes.Role
	listRoles := func() error {
		return db.NewSelect().Model(&roles).Column("transaction_groups").Order("id").Scan(ctx)
	}
	require.ErrorContains(t, listRoles(), "builder_ai_query")

	migration, err := sqlmigration.NewRemoveScopedAIGrantsFactory().New(ctx, factory.ProviderSettings{}, sqlmigration.Config{})
	require.NoError(t, err)

	// Without the tuple table the deletion fails. The role edits must roll back too.
	require.Error(t, migration.Up(ctx, db))
	var unchanged string
	require.NoError(t, db.QueryRowContext(ctx, "SELECT transaction_groups FROM role WHERE id = 'mixed'").Scan(&unchanged))
	assert.JSONEq(t, mixed, unchanged)

	exec("CREATE TABLE tuple (store TEXT, object_type TEXT, relation TEXT, object_id TEXT)")
	objectID := func(selector string) string {
		return strings.TrimPrefix(coretypes.ResourceTelemetryResourceTraces.Object(orgID, selector), "telemetryresource:")
	}
	service := objectID("builder_ai_query/resource.service.name/agent")
	workspace := objectID("builder_ai_query/signoz.workspace.key.id/*")
	wildcard := objectID("builder_ai_query/*")
	builder := objectID("builder_query/resource.service.name/agent")
	for _, id := range []string{service, workspace, wildcard, builder} {
		exec("INSERT INTO tuple VALUES ('active', 'telemetryresource', 'read', ?)", id)
	}
	exec("INSERT INTO tuple VALUES ('other', 'telemetryresource', 'read', ?)", service)

	require.NoError(t, migration.Up(ctx, db))
	require.NoError(t, migration.Up(ctx, db))

	require.NoError(t, listRoles())
	require.Len(t, roles, 2)
	got, err := json.Marshal(roles[0].TransactionGroups)
	require.NoError(t, err)
	assert.JSONEq(t, `[
		{"relation":"read","objectGroup":{"resource":{"type":"telemetryresource","kind":"traces"},"selectors":["builder_ai_query/*","builder_query/resource.service.name/agent"]}},
		{"relation":"read","objectGroup":{"resource":{"type":"telemetryresource","kind":"logs"},"selectors":["*"]}}
	]`, string(got))
	assert.Empty(t, roles[1].TransactionGroups)

	var tuples []string
	require.NoError(t, db.NewSelect().Table("tuple").ColumnExpr("store || ':' || object_id").Scan(ctx, &tuples))
	assert.ElementsMatch(t, []string{"active:" + wildcard, "active:" + builder, "other:" + service}, tuples)
}
