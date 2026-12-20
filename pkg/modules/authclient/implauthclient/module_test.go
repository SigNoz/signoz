package implauthclient

import (
	"context"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCommunityModuleCustomWritesUnsupported(t *testing.T) {
	ctx := context.Background()
	sqlStore := newTestSQLStore(t)
	store := NewStore(sqlStore)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"})
	orgID := valuer.GenerateUUID()

	postable := &authtypes.PostableAuthClient{
		Name:         "lens",
		DisplayName:  "Lens",
		RedirectURIs: []string{"https://example.com/callback"},
		GrantTypes:   []authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeAuthorizationCode},
	}
	created, err := module.Create(ctx, orgID, postable)
	require.Error(t, err)
	assert.Nil(t, created)
	assert.True(t, errors.Ast(err, errors.TypeUnsupported))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientUnsupported))

	clients, err := module.ListByOrgID(ctx, orgID)
	require.NoError(t, err)
	assert.Empty(t, clients)

	postable.Name = "signoz-mcp"
	_, err = module.Create(ctx, orgID, postable)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientInvalidInput))

	_, err = module.Create(ctx, orgID, nil)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))

	custom := newTestCustomClient(t, orgID, "lens")
	require.NoError(t, store.Create(ctx, custom))

	displayName := "Updated"
	err = module.Update(ctx, orgID, custom.ID, &authtypes.UpdatableAuthClient{DisplayName: &displayName})
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeUnsupported))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientUnsupported))

	err = module.Delete(ctx, orgID, custom.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeUnsupported))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientUnsupported))

	_, err = module.Get(ctx, orgID, custom.ID)
	assert.NoError(t, err)
}

func TestCommunityModuleManagedWrites(t *testing.T) {
	ctx := context.Background()
	sqlStore := newTestSQLStore(t)
	store := NewStore(sqlStore)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"})
	orgID := valuer.GenerateUUID()
	managed := newTestManagedClient(t, orgID)
	require.NoError(t, store.Create(ctx, managed))

	enabled := true
	require.NoError(t, module.Update(ctx, orgID, managed.ID, &authtypes.UpdatableAuthClient{Enabled: &enabled}))

	got, err := module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.True(t, got.Enabled)
	assert.Equal(t, managed.DisplayName, got.DisplayName)

	displayName := "Changed"
	redirectURIs := []string{"https://example.com/changed"}
	grantTypes := []authtypes.AuthClientGrantType{authtypes.AuthClientGrantTypeRefreshToken}
	testCases := []struct {
		name      string
		updatable *authtypes.UpdatableAuthClient
	}{
		{name: "NilRequest", updatable: nil},
		{name: "DisplayName", updatable: &authtypes.UpdatableAuthClient{DisplayName: &displayName}},
		{name: "RedirectURIs", updatable: &authtypes.UpdatableAuthClient{RedirectURIs: &redirectURIs}},
		{name: "GrantTypes", updatable: &authtypes.UpdatableAuthClient{GrantTypes: &grantTypes}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := module.Update(ctx, orgID, managed.ID, testCase.updatable)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientInvalidInput))
		})
	}

	err = module.Delete(ctx, orgID, managed.ID)
	require.Error(t, err)
	assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	assert.True(t, errors.Asc(err, authtypes.ErrCodeAuthClientInvalidInput))

	got, err = module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.Equal(t, managed.DisplayName, got.DisplayName)
	assert.Equal(t, managed.RedirectURIs, got.RedirectURIs)
	assert.Equal(t, managed.GrantTypes, got.GrantTypes)

	require.NoError(t, module.Update(ctx, orgID, managed.ID, &authtypes.UpdatableAuthClient{}))

	enabled = false
	require.NoError(t, module.Update(ctx, orgID, managed.ID, &authtypes.UpdatableAuthClient{Enabled: &enabled}))

	got, err = module.Get(ctx, orgID, managed.ID)
	require.NoError(t, err)
	assert.False(t, got.Enabled)
}

func TestCommunityModuleReadsAndStats(t *testing.T) {
	ctx := context.Background()
	sqlStore := newTestSQLStore(t)
	store := NewStore(sqlStore)
	module := NewModule(store, authclient.Config{Domain: "signozauthclient.com"})
	orgID := valuer.GenerateUUID()

	managed := newTestManagedClient(t, orgID)
	customOne := newTestCustomClient(t, orgID, "lens")
	customTwo := newTestCustomClient(t, orgID, "prism")
	for _, client := range []*authtypes.AuthClient{managed, customOne, customTwo} {
		require.NoError(t, store.Create(ctx, client))
	}

	got, err := module.GetByOrgIDAndClientID(ctx, orgID, customOne.ClientID)
	require.NoError(t, err)
	assert.Equal(t, customOne.ID, got.ID)

	clients, err := module.ListByOrgID(ctx, orgID)
	require.NoError(t, err)
	assert.Len(t, clients, 3)

	stats, err := module.Collect(ctx, orgID)
	require.NoError(t, err)
	assert.Equal(t, map[string]any{
		"authclient.managed.count": int64(1),
		"authclient.custom.count":  int64(2),
		"authclient.count":         int64(3),
	}, stats)

	stats, err = module.Collect(ctx, valuer.GenerateUUID())
	require.NoError(t, err)
	assert.Equal(t, map[string]any{"authclient.count": int64(0)}, stats)
}
