package rules

import (
	"bytes"
	"context"
	"log/slog"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/instrumentation/loghandler"
	"github.com/stretchr/testify/assert"
)

func TestTask_Eval_PanicLoggedAsFatal(t *testing.T) {
	testCases := []struct {
		name    string
		newTask func(opts *ManagerOptions) Task
	}{
		{
			name: "RuleTask_RulePanics_FatalException",
			newTask: func(opts *ManagerOptions) Task {
				return NewRuleTask("rule-task-panics", "", time.Minute, []Rule{(*ThresholdRule)(nil)}, opts, nil)
			},
		},
		{
			name: "PromRuleTask_RulePanics_FatalException",
			newTask: func(opts *ManagerOptions) Task {
				return NewPromRuleTask("prom-rule-task-panics", "", time.Minute, []Rule{(*PromRule)(nil)}, opts, nil)
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var logs bytes.Buffer
			logger := slog.New(loghandler.New(slog.NewJSONHandler(&logs, nil), loghandler.NewException()))
			task := testCase.newTask(&ManagerOptions{Logger: logger})

			assert.NotPanics(t, func() { task.Eval(context.Background(), time.Now()) })

			assert.Contains(t, logs.String(), `"exception.type":"fatal"`)
			assert.Contains(t, logs.String(), `"exception.code":"fatal"`)
			assert.Contains(t, logs.String(), `"exception.stacktrace":`)
		})
	}
}
