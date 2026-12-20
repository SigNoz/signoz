package sqltokenizerstore

import (
	"context"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestDeleteByRefreshTokenQuery(t *testing.T) {
	testCases := []struct {
		name     string
		provider string
		query    string
	}{
		{
			name:     "SQLite",
			provider: "sqlite",
			query:    `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)$`,
		},
		{
			name:     "Postgres",
			provider: "postgres",
			query:    `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\) FOR UPDATE$`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sqlStore := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherRegexp)
			store := NewStore(sqlStore)
			const refreshToken = "refresh-token"
			tokenID := valuer.GenerateUUID()
			sqlStore.Mock().ExpectQuery(testCase.query).
				WillReturnRows(sqlmock.NewRows([]string{"id", "refresh_token", "access_token", "prev_access_token"}).AddRow(tokenID.StringValue(), refreshToken, "access-token", "previous-access-token"))
			sqlStore.Mock().ExpectExec(`DELETE FROM .*auth_token.* WHERE \(id IN \(.*\)\)$`).
				WillReturnResult(sqlmock.NewResult(0, 1))

			tokens, err := store.DeleteByRefreshToken(context.Background(), refreshToken)

			require.NoError(t, err)
			require.Len(t, tokens, 1)
			assert.Equal(t, tokenID, tokens[0].ID)
			assert.Equal(t, "access-token", tokens[0].AccessToken)
			assert.Equal(t, "previous-access-token", tokens[0].PrevAccessToken)
			require.NoError(t, sqlStore.Mock().ExpectationsWereMet())
		})
	}
}

func TestGetOrUpdateByRefreshTokenOrPrevRefreshTokenQuery(t *testing.T) {
	testCases := []struct {
		name     string
		provider string
		query    string
	}{
		{
			name:     "SQLite",
			provider: "sqlite",
			query:    `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)$`,
		},
		{
			name:     "Postgres",
			provider: "postgres",
			query:    `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\) FOR UPDATE$`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sqlStore := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherRegexp)
			store := NewStore(sqlStore)
			const refreshToken = "refresh-token"
			sqlStore.Mock().ExpectQuery(testCase.query).
				WillReturnRows(sqlmock.NewRows([]string{"refresh_token"}).AddRow(refreshToken))

			updaterCalled := false
			err := store.GetOrUpdateByRefreshTokenOrPrevRefreshToken(context.Background(), refreshToken, func(_ context.Context, token *authtypes.StorableToken) error {
				updaterCalled = true
				assert.Equal(t, refreshToken, token.RefreshToken)
				return nil
			})
			require.NoError(t, err)
			assert.True(t, updaterCalled)
			require.NoError(t, sqlStore.Mock().ExpectationsWereMet())
		})
	}
}
