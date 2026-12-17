package implnotificationtemplate

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func newTestModule(t *testing.T) (*module, sqlstore.SQLStore, valuer.UUID) {
	t.Helper()
	ctx := context.Background()

	store, err := sqlitesqlstore.New(ctx, factorytest.NewSettings(), sqlstore.Config{
		Provider:   "sqlite",
		Connection: sqlstore.ConnectionConfig{MaxOpenConns: 10},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "test.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)

	orgID := valuer.GenerateUUID()
	_, err = store.BunDB().Exec(`CREATE TABLE organizations (id TEXT PRIMARY KEY)`)
	require.NoError(t, err)
	_, err = store.BunDB().Exec(`INSERT INTO organizations (id) VALUES (?)`, orgID.StringValue())
	require.NoError(t, err)

	schema, err := sqlitesqlschema.New(ctx, factorytest.NewSettings(), sqlschema.Config{}, store)
	require.NoError(t, err)
	migration, err := sqlmigration.NewAddNotificationTemplateFactory(store, schema).New(ctx, factorytest.NewSettings(), sqlmigration.Config{})
	require.NoError(t, err)
	require.NoError(t, migration.Up(ctx, store.BunDB()))
	require.NoError(t, migration.Up(ctx, store.BunDB()))

	return NewModule(NewStore(store)).(*module), store, orgID
}

func defaultsByAlertType(t *testing.T, module *module, orgID valuer.UUID) map[ruletypes.AlertType]*notificationtemplatetypes.NotificationTemplate {
	t.Helper()

	templates, err := module.List(context.Background(), orgID, "")
	require.NoError(t, err)

	defaults := make(map[ruletypes.AlertType]*notificationtemplatetypes.NotificationTemplate)
	for _, template := range templates {
		if template.IsDefault {
			require.NotContains(t, defaults, template.AlertType)
			defaults[template.AlertType] = template
		}
	}
	return defaults
}

func TestCreateManagedTemplates(t *testing.T) {
	ctx := context.Background()
	module, _, orgID := newTestModule(t)

	require.NoError(t, module.CreateManagedTemplates(ctx, orgID))

	templates, err := module.List(ctx, orgID, "")
	require.NoError(t, err)
	assert.Len(t, templates, len(notificationtemplatetypes.NewManagedNotificationTemplates(orgID, time.Now())))

	defaults := defaultsByAlertType(t, module, orgID)
	for _, alertType := range notificationtemplatetypes.SupportedAlertTypes() {
		require.Contains(t, defaults, alertType)
		assert.Equal(t, notificationtemplatetypes.TemplateTypeManaged, defaults[alertType].Type)
		assert.Equal(t, notificationtemplatetypes.ManagedDefaultName(alertType), defaults[alertType].Name)
	}
}

func TestSeedMigrationMatchesManagedTemplates(t *testing.T) {
	ctx := context.Background()
	module, store, orgID := newTestModule(t)

	migration, err := sqlmigration.NewAddManagedNotificationTemplatesFactory().New(ctx, factorytest.NewSettings(), sqlmigration.Config{})
	require.NoError(t, err)
	require.NoError(t, migration.Up(ctx, store.BunDB()))
	require.NoError(t, migration.Up(ctx, store.BunDB()))

	seeded, err := module.List(ctx, orgID, "")
	require.NoError(t, err)

	expected := notificationtemplatetypes.NewManagedNotificationTemplates(orgID, time.Now())
	require.Len(t, seeded, len(expected))
	for i, template := range expected {
		assert.Equal(t, template.Name, seeded[i].Name)
		assert.Equal(t, template.Description, seeded[i].Description)
		assert.Equal(t, template.Body, seeded[i].Body)
		assert.Equal(t, template.AlertType, seeded[i].AlertType)
		assert.Equal(t, template.Type, seeded[i].Type)
		assert.Equal(t, template.IsDefault, seeded[i].IsDefault)
	}
}

func TestDefaultSwitching(t *testing.T) {
	ctx := context.Background()
	module, _, orgID := newTestModule(t)
	require.NoError(t, module.CreateManagedTemplates(ctx, orgID))
	managed := defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeLogs]

	custom, err := module.Create(ctx, orgID, "editor@signoz.io", &notificationtemplatetypes.PostableNotificationTemplate{Name: "Payments on-call", Body: "$rule.name fired", AlertType: ruletypes.AlertTypeLogs, IsDefault: true})
	require.NoError(t, err)
	assert.Equal(t, custom.ID, defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeLogs].ID)
	managedAfterCreate, err := module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.False(t, managedAfterCreate.IsDefault)

	_, err = module.Update(ctx, orgID, managed.ID, "editor@signoz.io", &notificationtemplatetypes.UpdatableNotificationTemplate{Name: managed.Name, Description: managed.Description, Body: managed.Body, IsDefault: true})
	require.NoError(t, err)
	assert.Equal(t, managed.ID, defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeLogs].ID)

	_, err = module.Update(ctx, orgID, custom.ID, "editor@signoz.io", &notificationtemplatetypes.UpdatableNotificationTemplate{Name: custom.Name, Body: custom.Body, IsDefault: true})
	require.NoError(t, err)
	require.NoError(t, module.Delete(ctx, orgID, custom.ID))
	assert.Equal(t, managed.ID, defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeLogs].ID)

	_, err = module.Get(ctx, orgID, custom.ID)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
}

func TestManagedTemplatesAreReadOnly(t *testing.T) {
	ctx := context.Background()
	module, _, orgID := newTestModule(t)
	require.NoError(t, module.CreateManagedTemplates(ctx, orgID))
	managed := defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeMetric]

	_, err := module.Update(ctx, orgID, managed.ID, "editor@signoz.io", &notificationtemplatetypes.UpdatableNotificationTemplate{Name: managed.Name, Body: "changed", IsDefault: true})
	require.NoError(t, err)

	err = module.Delete(ctx, orgID, managed.ID)
	assert.True(t, errors.Asc(err, notificationtemplatetypes.ErrCodeNotificationTemplateReadOnly))

	unchanged, err := module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.Equal(t, managed.Body, unchanged.Body)
}

func TestTemplatesAreScopedToOrg(t *testing.T) {
	ctx := context.Background()
	module, _, orgID := newTestModule(t)
	require.NoError(t, module.CreateManagedTemplates(ctx, orgID))
	managed := defaultsByAlertType(t, module, orgID)[ruletypes.AlertTypeMetric]

	_, err := module.Get(ctx, valuer.GenerateUUID(), managed.ID)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
}
