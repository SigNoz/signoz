package cmd

import (
	"context"
	"log/slog"
	"net"
	"path/filepath"
	"testing"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/signoz"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMetastoreSync_DoesNotBindMetricsPort(t *testing.T) {
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	require.NoError(t, err)
	defer lis.Close()

	_, port, err := net.SplitHostPort(lis.Addr().String())
	require.NoError(t, err)

	dbPath := filepath.Join(t.TempDir(), "signoz.db")
	t.Setenv("SIGNOZ_SQLSTORE_SQLITE_PATH", dbPath)
	t.Setenv("SIGNOZ_INSTRUMENTATION_METRICS_ENABLED", "true")
	t.Setenv("SIGNOZ_INSTRUMENTATION_METRICS_READERS_PULL_EXPORTER_PROMETHEUS_HOST", "127.0.0.1")
	t.Setenv("SIGNOZ_INSTRUMENTATION_METRICS_READERS_PULL_EXPORTER_PROMETHEUS_PORT", port)

	ctx := context.Background()
	config, err := NewSigNozConfig(ctx, slog.New(slog.DiscardHandler), nil)
	require.NoError(t, err)
	require.True(t, config.Instrumentation.Metrics.Enabled)

	sqlstoreFactories := func() factory.NamedMap[factory.ProviderFactory[sqlstore.SQLStore, sqlstore.Config]] {
		baseFactories := signoz.NewSQLStoreProviderFactories()
		sqliteFactory, err := baseFactories.Get("sqlite")
		require.NoError(t, err)

		return factory.MustNewNamedMap(
			factory.NewProviderFactory(sqliteFactory.Name(), func(ctx context.Context, settings factory.ProviderSettings, cfg sqlstore.Config) (sqlstore.SQLStore, error) {
				store, err := sqliteFactory.New(ctx, settings, cfg)
				if err == nil {
					t.Cleanup(func() {
						_ = store.SQLDB().Close()
					})
				}
				return store, err
			}),
		)
	}

	err = runSyncUp(ctx, config, sqlstoreFactories, signoz.NewSQLSchemaProviderFactories)
	require.NoError(t, err)

	err = runSyncCheck(ctx, config, sqlstoreFactories, signoz.NewSQLSchemaProviderFactories)
	require.NoError(t, err)

	assert.True(t, config.Instrumentation.Metrics.Enabled)
}
