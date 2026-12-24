package implauthclient

import (
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
)

func TestCompileListFilter(t *testing.T) {
	store := &store{sqlstore: sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherEqual)}

	testCases := []struct {
		name          string
		query         string
		expectedSQL   string
		expectedArgs  []any
		expectedError bool
	}{
		{
			name:        "Empty_MatchesEverything",
			query:       "",
			expectedSQL: "",
		},
		{
			name:         "BareToken_SearchesNameOrDisplayName",
			query:        "lens",
			expectedSQL:  "(lower(COALESCE(auth_client.name, '')) LIKE LOWER(?) ESCAPE '\\' OR lower(COALESCE(auth_client.display_name, '')) LIKE LOWER(?) ESCAPE '\\')",
			expectedArgs: []any{"%lens%", "%lens%"},
		},
		{
			name:         "TypeEqualsAndEnabled_Combined",
			query:        "type = 'custom' AND enabled = true",
			expectedSQL:  "(auth_client.type = ? AND auth_client.enabled = ?)",
			expectedArgs: []any{"custom", true},
		},
		{
			name:         "DisplayNameContains_Compared",
			query:        "display_name CONTAINS 'cursor'",
			expectedSQL:  "auth_client.display_name LIKE ? ESCAPE '\\'",
			expectedArgs: []any{"%cursor%"},
		},
		{
			name:         "UpdatedAtBeforeTimestamp_Compared",
			query:        "updated_at < '2026-01-01T00:00:00Z'",
			expectedSQL:  "auth_client.updated_at < ?",
			expectedArgs: []any{time.Date(2026, time.January, 1, 0, 0, 0, 0, time.UTC)},
		},
		{
			name:          "UnknownKey_Rejected",
			query:         "client_id = 'abc'",
			expectedError: true,
		},
		{
			name:          "ContainsOnType_Rejected",
			query:         "type CONTAINS cust",
			expectedError: true,
		},
		{
			name:          "GreaterThanOnEnabled_Rejected",
			query:         "enabled > true",
			expectedError: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			compiled, err := store.compileListFilter(testCase.query)
			if testCase.expectedError {
				assert.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.expectedSQL, compiled.SQL)
			assert.Equal(t, testCase.expectedArgs, compiled.Args)
		})
	}
}
