package implauthclient

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/licensing/licensingtest"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	pkgimplauthclient "github.com/SigNoz/signoz/pkg/modules/authclient/implauthclient"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/licensetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func newTestSQLStore(t *testing.T) sqlstore.SQLStore {
	t.Helper()

	store, err := sqlitesqlstore.New(context.Background(), factorytest.NewSettings(), sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: 1,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "test.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() {
		assert.NoError(t, store.SQLDB().Close())
	})

	_, err = store.BunDB().NewCreateTable().Model((*authtypes.AuthClient)(nil)).IfNotExists().Exec(context.Background())
	require.NoError(t, err)
	_, err = store.BunDB().Exec(`CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_client_org_id_name ON auth_client (org_id, name)`)
	require.NoError(t, err)
	_, err = store.BunDB().Exec(`CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_client_org_id_client_id ON auth_client (org_id, client_id)`)
	require.NoError(t, err)

	return store
}

func newTestCustomClient(t *testing.T, orgID valuer.UUID, name string) *authtypes.AuthClient {
	t.Helper()

	client, err := authtypes.NewCustomAuthClient(orgID, &authtypes.PostableAuthClient{
		Name:         name,
		DisplayName:  name + " display",
		RedirectURIs: []string{"https://example.com/callback"},
		GrantTypes:   []authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode},
	}, "signozauthclient.com")
	require.NoError(t, err)
	return client
}

func newTestPostable(name string) *authtypes.PostableAuthClient {
	return &authtypes.PostableAuthClient{
		Name:         name,
		DisplayName:  name + " display",
		RedirectURIs: []string{"https://example.com/callback"},
		GrantTypes:   []authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode},
	}
}

func TestEnterpriseModuleCustomWritesRequireLicense(t *testing.T) {
	ctx := context.Background()
	store := pkgimplauthclient.NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	custom := newTestCustomClient(t, orgID, "lens")
	require.NoError(t, store.Create(ctx, custom))

	licensing := licensingtest.NewMockLicensing(t)
	licensing.EXPECT().GetActive(mock.Anything, orgID).Return(nil, errors.New(errors.TypeNotFound, errors.CodeNotFound, "license not found")).Times(3)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"}, licensing)

	created, err := module.Create(ctx, orgID, newTestPostable("prism"))
	require.Error(t, err)
	assert.Nil(t, created)
	assert.True(t, errors.Ast(err, errors.TypeLicenseUnavailable))
	assert.True(t, errors.Asc(err, errors.CodeLicenseUnavailable))

	displayName := "Changed"
	err = module.Update(ctx, orgID, custom.ID, &authtypes.UpdatableAuthClient{DisplayName: &displayName})
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeLicenseUnavailable))
	assert.True(t, errors.Asc(err, errors.CodeLicenseUnavailable))

	err = module.Delete(ctx, orgID, custom.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeLicenseUnavailable))
	assert.True(t, errors.Asc(err, errors.CodeLicenseUnavailable))

	got, err := module.Get(ctx, orgID, custom.ID)
	require.NoError(t, err)
	assert.Equal(t, custom.DisplayName, got.DisplayName)

	clients, err := module.ListByOrgID(ctx, orgID)
	require.NoError(t, err)
	assert.Len(t, clients, 1)
}

func TestEnterpriseModuleCustomLifecycleWithLicense(t *testing.T) {
	ctx := context.Background()
	store := pkgimplauthclient.NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	licensing := licensingtest.NewMockLicensing(t)
	licensing.EXPECT().GetActive(mock.Anything, orgID).Return(&licensetypes.License{}, nil).Times(3)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"}, licensing)

	created, err := module.Create(ctx, orgID, newTestPostable("lens"))
	require.NoError(t, err)
	assert.Regexp(t, "^"+strings.ReplaceAll(orgID.String(), "-", "")+`-lens-[0-9a-f]{16}\.signozauthclient\.com$`, created.ClientID)
	assert.True(t, created.ConsentRequired)
	assert.True(t, created.Enabled)

	displayName := "Lens updated"
	require.NoError(t, module.Update(ctx, orgID, created.ID, &authtypes.UpdatableAuthClient{DisplayName: &displayName}))

	got, err := module.GetByOrgIDAndClientID(ctx, orgID, created.ClientID)
	require.NoError(t, err)
	assert.Equal(t, displayName, got.DisplayName)
	assert.Equal(t, created.RedirectURIs, got.RedirectURIs)
	assert.Equal(t, created.GrantTypes, got.GrantTypes)
	assert.True(t, got.Enabled)
	assert.True(t, got.ConsentRequired)

	require.NoError(t, module.Delete(ctx, orgID, created.ID))

	_, err = module.Get(ctx, orgID, created.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeNotFound))
}

func TestEnterpriseModuleManagedWritesDoNotRequireLicense(t *testing.T) {
	ctx := context.Background()
	store := pkgimplauthclient.NewStore(newTestSQLStore(t))
	orgID := valuer.GenerateUUID()
	managed, err := authtypes.NewManagedAuthClient(
		"signoz-mcp",
		"SigNoz MCP",
		[]string{"https://example.com/mcp/callback"},
		[]authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode},
		"signozauthclient.com",
		true,
		orgID,
	)
	require.NoError(t, err)
	require.NoError(t, store.Create(ctx, managed))

	licensing := licensingtest.NewMockLicensing(t)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"}, licensing)

	enabled := true
	require.NoError(t, module.Update(ctx, orgID, managed.ID, &authtypes.UpdatableAuthClient{Enabled: &enabled}))

	got, err := module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.True(t, got.Enabled)

	err = module.Delete(ctx, orgID, managed.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))

	_, err = module.Create(ctx, orgID, newTestPostable("signoz-mcp"))
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
}
