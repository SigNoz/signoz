package rules

import (
	"context"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagerserver"
	alertmanagermock "github.com/SigNoz/signoz/pkg/alertmanager/alertmanagertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTask_Stop(t *testing.T) {
	testCases := []struct {
		name          string
		newTask       func(frequency time.Duration, opts *ManagerOptions) Task
		frequency     time.Duration
		runBeforeStop bool
	}{
		{
			name: "RuleTask_StopBeforeRun_NoEvaluation",
			newTask: func(frequency time.Duration, opts *ManagerOptions) Task {
				return NewRuleTask("rule-task-never-started", "", frequency, nil, opts, nil)
			},
			frequency: time.Nanosecond,
		},
		{
			name: "PromRuleTask_StopBeforeRun_NoEvaluation",
			newTask: func(frequency time.Duration, opts *ManagerOptions) Task {
				return NewPromRuleTask("prom-rule-task-never-started", "", frequency, nil, opts, nil)
			},
			frequency: time.Nanosecond,
		},
		{
			name: "RuleTask_StopAfterRun_WaitsForRun",
			newTask: func(frequency time.Duration, opts *ManagerOptions) Task {
				return NewRuleTask("rule-task-running", "", frequency, nil, opts, nil)
			},
			frequency:     time.Hour,
			runBeforeStop: true,
		},
		{
			name: "PromRuleTask_StopAfterRun_WaitsForRun",
			newTask: func(frequency time.Duration, opts *ManagerOptions) Task {
				return NewPromRuleTask("prom-rule-task-running", "", frequency, nil, opts, nil)
			},
			frequency:     time.Hour,
			runBeforeStop: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			ctx := context.Background()
			task := testCase.newTask(testCase.frequency, &ManagerOptions{Logger: instrumentationtest.New().Logger()})

			runReturned := make(chan struct{})
			if testCase.runBeforeStop {
				go func() {
					task.Run(ctx)
					close(runReturned)
				}()

				require.Eventually(t, func() bool { return hasTaskStarted(task) }, 5*time.Second, time.Millisecond)
			}

			stopReturned := make(chan struct{})
			go func() {
				task.Stop()
				close(stopReturned)
			}()

			select {
			case <-stopReturned:
			case <-time.After(5 * time.Second):
				require.FailNow(t, "Stop did not return")
			}

			if !testCase.runBeforeStop {
				go func() {
					task.Run(ctx)
					close(runReturned)
				}()
			}

			select {
			case <-runReturned:
			case <-time.After(5 * time.Second):
				require.FailNow(t, "Run did not return after Stop")
			}

			assert.True(t, task.(interface{ GetLastEvaluation() time.Time }).GetLastEvaluation().IsZero())
		})
	}
}

func TestManager_MutateRuleBeforeRun(t *testing.T) {
	testCases := []struct {
		name      string
		rule      ruletypes.PostableRule
		mutate    func(ctx context.Context, m *Manager, orgID valuer.UUID, taskName string, rule ruletypes.PostableRule) error
		wantTasks int
	}{
		{
			name: "ThresholdRule_Edit_Returns",
			rule: ThresholdRuleAtLeastOnceValueAbove(10, nil),
			mutate: func(ctx context.Context, m *Manager, orgID valuer.UUID, taskName string, rule ruletypes.PostableRule) error {
				return m.syncRuleStateWithTask(ctx, orgID, taskName, &rule)
			},
			wantTasks: 1,
		},
		{
			name: "ThresholdRule_Disable_Returns",
			rule: ThresholdRuleAtLeastOnceValueAbove(20, nil),
			mutate: func(ctx context.Context, m *Manager, orgID valuer.UUID, taskName string, rule ruletypes.PostableRule) error {
				rule.Disabled = true
				return m.syncRuleStateWithTask(ctx, orgID, taskName, &rule)
			},
		},
		{
			name: "ThresholdRule_Delete_Returns",
			rule: ThresholdRuleAtLeastOnceValueAbove(30, nil),
			mutate: func(_ context.Context, m *Manager, _ valuer.UUID, taskName string, _ ruletypes.PostableRule) error {
				m.deleteTask(taskName)
				return nil
			},
		},
		{
			name: "PromRule_Edit_Returns",
			rule: BuildPromAtLeastOnceValueAbove(40, nil),
			mutate: func(ctx context.Context, m *Manager, orgID valuer.UUID, taskName string, rule ruletypes.PostableRule) error {
				return m.syncRuleStateWithTask(ctx, orgID, taskName, &rule)
			},
			wantTasks: 1,
		},
		{
			name: "PromRule_Disable_Returns",
			rule: BuildPromAtLeastOnceValueAbove(50, nil),
			mutate: func(ctx context.Context, m *Manager, orgID valuer.UUID, taskName string, rule ruletypes.PostableRule) error {
				rule.Disabled = true
				return m.syncRuleStateWithTask(ctx, orgID, taskName, &rule)
			},
		},
		{
			name: "PromRule_Delete_Returns",
			rule: BuildPromAtLeastOnceValueAbove(60, nil),
			mutate: func(_ context.Context, m *Manager, _ valuer.UUID, taskName string, _ ruletypes.PostableRule) error {
				m.deleteTask(taskName)
				return nil
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			ctx := context.Background()
			orgID := valuer.GenerateUUID()
			taskName := prepareTaskName(valuer.GenerateUUID().StringValue())

			m := NewTestManager(t, &TestManagerOptions{
				AlertmanagerHook: func(am alertmanager.Alertmanager) {
					am.(*alertmanagermock.MockAlertmanager).On("Config").Return(alertmanagerserver.Config{ExternalURL: mustParseURL(t, "http://localhost:8080")})
				},
				ManagerOptionsHook: func(opts *ManagerOptions) {
					opts.Context = ctx
				},
			})

			require.NoError(t, m.syncRuleStateWithTask(ctx, orgID, taskName, &testCase.rule))
			require.Len(t, m.RuleTasks(), 1)

			mutated := make(chan error, 1)
			go func() {
				mutated <- testCase.mutate(ctx, m, orgID, taskName, testCase.rule)
			}()

			select {
			case err := <-mutated:
				require.NoError(t, err)
			case <-time.After(5 * time.Second):
				require.FailNow(t, "rule change did not return before the manager started running")
			}

			assert.Len(t, m.RuleTasks(), testCase.wantTasks)

			m.run(ctx)
			m.Stop(ctx)
		})
	}
}

func hasTaskStarted(task Task) bool {
	switch task := task.(type) {
	case *RuleTask:
		return task.started.Load()
	case *PromRuleTask:
		return task.started.Load()
	}

	return false
}
