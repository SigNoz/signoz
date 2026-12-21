package rules

import (
	"context"
	"encoding/json"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/ruler/rulestore/sqlrulestore"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// Runs hostile filters against a real SQLite rule table through the production store query.
func TestListFilterInjection(t *testing.T) {
	store := newInjectionTestStore(t)
	ruleStore := sqlrulestore.NewRuleStore(store, nil, factorytest.NewSettings())

	orgID := valuer.GenerateUUID().StringValue()
	otherOrgID := valuer.GenerateUUID().StringValue()
	seedRule(t, store, orgID, "payments latency", map[string]string{"team": "payments", "severity": "critical"})
	seedRule(t, store, orgID, "infra cpu", map[string]string{"team": "infra"})
	seedRule(t, store, orgID, "dollar key rule", map[string]string{"a$0": "x", "a$1": "MARKER", "c${0}": "prod", "d$$e": "Stage"})
	seedRule(t, store, orgID, "plain key rule", map[string]string{"a": "x"})
	seedRule(t, store, otherOrgID, "other org payments", map[string]string{"team": "payments"})
	allOrgRules := []string{"dollar key rule", "infra cpu", "payments latency", "plain key rule"}

	testCases := []struct {
		name                     string
		query                    string
		expectedNames            []string
		expectedErrShouldContain string
	}{
		{
			name:          "ValueQuoteBreakout_BoundAsLiteral_MatchesNothing",
			query:         `labels.team = 'x\' OR \'1\'=\'1'`,
			expectedNames: []string{},
		},
		{
			name:          "ValueStatementStacking_BoundAsLiteral_TableIntact",
			query:         `name = 'x\'; DROP TABLE rule; --'`,
			expectedNames: []string{},
		},
		{
			name:          "ValueCommentTerminator_BoundAsLiteral_MatchesNothing",
			query:         `labels.team = 'payments\' --'`,
			expectedNames: []string{},
		},
		{
			name:          "ValueQuestionMark_DoesNotShiftBindArgs",
			query:         `labels.team = '?' OR labels.team = 'infra'`,
			expectedNames: []string{"infra cpu"},
		},
		{
			name:          "ValueDollarPlaceholder_DoesNotShiftBindArgs",
			query:         `labels.team = '$0' OR labels.team = 'infra'`,
			expectedNames: []string{"infra cpu"},
		},
		{
			name:          "FreeTextQuoteBreakout_BoundAsLiteral_MatchesNothing",
			query:         `"' OR 1=1 --"`,
			expectedNames: []string{},
		},
		{
			name:          "KeyDollarDigitExists_TargetsExactLabelOnly",
			query:         `labels.a$0 EXISTS`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarDigitNotExists_ExcludesExactLabelOnly",
			query:         `labels.a$0 NOT EXISTS`,
			expectedNames: []string{"infra cpu", "payments latency", "plain key rule"},
		},
		{
			name:          "KeyDollarDigitContains_TargetsExactLabelOnly",
			query:         `labels.a$0 CONTAINS 'x'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "BareKeyDollarDigitLike_TargetsExactLabelOnly",
			query:         `a$0 LIKE 'x'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarOneLike_DoesNotBreakOutOfQuotes",
			query:         `labels.a$1 LIKE 'MARKER'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarOneLikeHostileValue_BoundAsLiteral",
			query:         `labels.a$1 LIKE 'x\' OR 1=1 --'`,
			expectedNames: []string{},
		},
		{
			name:          "KeyDollarOneILike_DoesNotBreakOutOfQuotes",
			query:         `labels.a$1 ILIKE 'marker'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarOneContains_DoesNotBreakOutOfQuotes",
			query:         `labels.a$1 CONTAINS 'MARK'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarBraceAndDoubleDollar_KeptLiteral",
			query:         `labels.c${0} LIKE 'prod%' AND labels.d$$e ILIKE 'stage%'`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarOneExistsAfterPredicate_DoesNotExpandFirstArg",
			query:         `name = 'dollar key rule' AND labels.a$1 EXISTS`,
			expectedNames: []string{"dollar key rule"},
		},
		{
			name:          "KeyDollarZeroExistsAfterPredicate_DoesNotDropArgs",
			query:         `name = 'payments latency' AND labels.a$0 EXISTS`,
			expectedNames: []string{},
		},
		{
			name:          "OrFilter_CannotEscapeOrgScope",
			query:         `labels.team = 'payments' OR name LIKE '%'`,
			expectedNames: allOrgRules,
		},
		{
			name:                     "KeyQuoteBreakout_Rejected",
			query:                    `labels.team' OR '1'='1 = 'x'`,
			expectedErrShouldContain: "syntax error",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			compiled, err := CompileListFilter(testCase.query, store.Formatter())
			if testCase.expectedErrShouldContain != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), testCase.expectedErrShouldContain)
				return
			}
			require.NoError(t, err)

			storedRules, err := ruleStore.GetStoredRulesMatching(context.Background(), orgID, compiled.SQL, compiled.Args)
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedNames, ruleNames(t, storedRules))

			assert.Equal(t, 5, countAllRules(t, store), "rule table must stay intact")
		})
	}
}

func newInjectionTestStore(t *testing.T) sqlstore.SQLStore {
	t.Helper()
	store, err := sqlitesqlstore.New(context.Background(), factorytest.NewSettings(), sqlstore.Config{
		Provider:   "sqlite",
		Connection: sqlstore.ConnectionConfig{MaxOpenConns: 1},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "rules.db"),
			Mode:            "wal",
			BusyTimeout:     5 * time.Second,
			TransactionMode: "deferred",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() { _ = store.BunDB().Close() })

	_, err = store.BunDB().NewCreateTable().Model((*ruletypes.StorableRule)(nil)).Exec(context.Background())
	require.NoError(t, err)
	return store
}

func seedRule(t *testing.T, store sqlstore.SQLStore, orgID, name string, labels map[string]string) {
	t.Helper()
	data, err := json.Marshal(map[string]any{"alert": name, "description": "", "labels": labels})
	require.NoError(t, err)

	storableRule := &ruletypes.StorableRule{Data: string(data), OrgID: orgID}
	storableRule.ID = valuer.GenerateUUID()
	_, err = store.BunDB().NewInsert().Model(storableRule).Exec(context.Background())
	require.NoError(t, err)
}

func ruleNames(t *testing.T, storedRules []*ruletypes.StorableRule) []string {
	t.Helper()
	names := make([]string, 0, len(storedRules))
	for _, storedRule := range storedRules {
		var data struct {
			Alert string `json:"alert"`
		}
		require.NoError(t, json.Unmarshal([]byte(storedRule.Data), &data))
		names = append(names, data.Alert)
	}
	slices.Sort(names)
	return names
}

func countAllRules(t *testing.T, store sqlstore.SQLStore) int {
	t.Helper()
	count, err := store.BunDB().NewSelect().Model((*ruletypes.StorableRule)(nil)).Count(context.Background())
	require.NoError(t, err)
	return count
}
