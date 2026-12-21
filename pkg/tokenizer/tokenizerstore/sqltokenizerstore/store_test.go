package sqltokenizerstore

import (
	"context"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/stretchr/testify/assert"
)

func TestGetOrUpdateByRefreshTokenOrPrevRefreshTokenQuery(t *testing.T) {
	testCases := []struct {
		name          string
		provider      string
		refreshToken  string
		expectedQuery string
	}{
		{
			name:          "SQLite",
			provider:      "sqlite",
			refreshToken:  "sqlite-refresh-token",
			expectedQuery: `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)$`,
		},
		{
			name:          "Postgres",
			provider:      "postgres",
			refreshToken:  "postgres-refresh-token",
			expectedQuery: `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\) FOR UPDATE$`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sqlStore := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherRegexp)
			store := NewStore(sqlStore)

			sqlStore.Mock().ExpectQuery(testCase.expectedQuery).WillReturnRows(sqlmock.NewRows([]string{"refresh_token"}).AddRow(testCase.refreshToken))

			updaterCalled := false
			err := store.GetOrUpdateByRefreshTokenOrPrevRefreshToken(context.Background(), testCase.refreshToken, func(_ context.Context, token *authtypes.StorableToken) error {
				updaterCalled = true
				assert.Equal(t, testCase.refreshToken, token.RefreshToken)
				return nil
			})

			assert.NoError(t, err)
			assert.True(t, updaterCalled)
			assert.NoError(t, sqlStore.Mock().ExpectationsWereMet())
		})
	}
}

func TestListByRefreshTokenOrPrevRefreshTokenQuery(t *testing.T) {
	testCases := []struct {
		name          string
		provider      string
		refreshToken  string
		expectedQuery string
	}{
		{
			name:          "SQLite",
			provider:      "sqlite",
			refreshToken:  "sqlite-list-refresh-token",
			expectedQuery: `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)$`,
		},
		{
			name:          "Postgres",
			provider:      "postgres",
			refreshToken:  "postgres-list-refresh-token",
			expectedQuery: `SELECT .* FROM .*auth_token.* WHERE \(refresh_token = .*\) OR \(prev_refresh_token = .*\)$`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sqlStore := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherRegexp)
			store := NewStore(sqlStore)

			sqlStore.Mock().ExpectQuery(testCase.expectedQuery).WillReturnRows(sqlmock.NewRows([]string{"refresh_token"}).AddRow(testCase.refreshToken).AddRow("rotated-" + testCase.refreshToken))

			tokens, err := store.ListByRefreshTokenOrPrevRefreshToken(context.Background(), testCase.refreshToken)

			assert.NoError(t, err)
			assert.Len(t, tokens, 2)
			assert.NoError(t, sqlStore.Mock().ExpectationsWereMet())
		})
	}
}
