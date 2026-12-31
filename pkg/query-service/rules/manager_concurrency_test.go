package rules

import (
	"context"
	"encoding/json"
	"sync"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagerserver"
	alertmanagermock "github.com/SigNoz/signoz/pkg/alertmanager/alertmanagertest"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/queryparser"
	"github.com/SigNoz/signoz/pkg/ruler/rulestore/sqlrulestore"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestManager_ConcurrentAccess(t *testing.T) {
	const (
		goroutines = 8
		iterations = 25
	)

	testCases := []struct {
		name string
		read func(ctx context.Context, m *Manager, id valuer.UUID) error
	}{
		{
			name: "SyncRule_NoReader_OneTask",
		},
		{
			name: "SyncRule_GetRule_NoRace",
			read: func(ctx context.Context, m *Manager, id valuer.UUID) error {
				_, err := m.GetRule(ctx, id)
				return err
			},
		},
		{
			name: "SyncRule_ListActiveRules_NoRace",
			read: func(_ context.Context, m *Manager, _ valuer.UUID) error {
				_, err := m.ListActiveRules()
				return err
			},
		},
		{
			name: "SyncRule_TriggeredAlerts_NoRace",
			read: func(_ context.Context, m *Manager, _ valuer.UUID) error {
				m.TriggeredAlerts()
				return nil
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			orgID := valuer.GenerateUUID()
			ruleID := valuer.GenerateUUID()
			taskName := prepareTaskName(ruleID.StringValue())

			rule := ThresholdRuleAtLeastOnceValueAbove(10, nil)
			ruleJSON, err := json.Marshal(rule)
			require.NoError(t, err)

			m := NewTestManager(t, &TestManagerOptions{
				AlertmanagerHook: func(am alertmanager.Alertmanager) {
					am.(*alertmanagermock.MockAlertmanager).On("Config").Return(alertmanagerserver.Config{ExternalURL: mustParseURL(t, "http://localhost:8080")})
				},
				SqlStoreHook: func(store sqlstore.SQLStore) {
					if testCase.read == nil {
						return
					}

					mock := store.(*sqlstoretest.Provider).Mock()
					mock.MatchExpectationsInOrder(false)
					for range goroutines * iterations {
						rows := sqlmock.NewRows([]string{"id", "data", "org_id"}).AddRow(ruleID.StringValue(), string(ruleJSON), orgID.StringValue())
						mock.ExpectQuery(`SELECT (.+) FROM "rule"`).WillReturnRows(rows)
					}
				},
				ManagerOptionsHook: func(opts *ManagerOptions) {
					settings := factorytest.NewSettings()
					opts.RuleStore = sqlrulestore.NewRuleStore(opts.SQLStore, queryparser.New(settings), settings)
					opts.Context = context.Background()
				},
			})
			m.run(context.Background())
			t.Cleanup(func() { m.Stop(context.Background()) })

			ctx := authtypes.NewContextWithClaims(context.Background(), authtypes.Claims{OrgID: orgID.StringValue()})

			var wg sync.WaitGroup
			start := make(chan struct{})

			for range goroutines {
				wg.Add(1)
				go func() {
					defer wg.Done()
					<-start

					for range iterations {
						assert.NoError(t, m.syncRuleStateWithTask(ctx, orgID, taskName, &rule))
					}
				}()

				if testCase.read == nil {
					continue
				}

				wg.Add(1)
				go func() {
					defer wg.Done()
					<-start

					for range iterations {
						assert.NoError(t, testCase.read(ctx, m, ruleID))
					}
				}()
			}

			close(start)

			finished := make(chan struct{})
			go func() {
				wg.Wait()
				close(finished)
			}()

			select {
			case <-finished:
			case <-time.After(time.Minute):
				require.FailNow(t, "concurrent rule access did not finish")
			}

			assert.Len(t, m.RuleTasks(), 1)
			assert.Len(t, m.Rules(), 1)
		})
	}
}
