package rules

import (
	"context"
	"errors"
	"log/slog"
	"testing"
	"time"

	ruletypes "github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type failingEvalRule struct {
	Rule
	sendAlertsCalls int
}

func (r *failingEvalRule) Eval(context.Context, time.Time) (int, error) {
	return 0, errors.New("query failed")
}
func (r *failingEvalRule) ID() string                          { return "rule-id" }
func (r *failingEvalRule) Name() string                        { return "rule" }
func (r *failingEvalRule) SetHealth(ruletypes.RuleHealth)      {}
func (r *failingEvalRule) SetLastError(error)                  {}
func (r *failingEvalRule) SetEvaluationDuration(time.Duration) {}
func (r *failingEvalRule) SetEvaluationTimestamp(time.Time)    {}
func (r *failingEvalRule) SendAlerts(context.Context, time.Time, time.Duration, time.Duration, NotifyFunc) {
	r.sendAlertsCalls++
}

func TestTaskEvalResendsAlertsWhenRuleEvalFails(t *testing.T) {
	opts := &ManagerOptions{Logger: slog.Default()}
	notify := func(context.Context, string, ...*ruletypes.Alert) {}

	t.Run("RuleTask", func(t *testing.T) {
		rule := &failingEvalRule{}
		task := NewRuleTask("task", "", time.Minute, []Rule{rule}, opts, notify)
		task.Eval(context.Background(), time.Now())
		require.Equal(t, 1, rule.sendAlertsCalls)
	})

	t.Run("PromRuleTask", func(t *testing.T) {
		rule := &failingEvalRule{}
		task := NewPromRuleTask("task", "", time.Minute, []Rule{rule}, opts, notify)
		task.Eval(context.Background(), time.Now())
		assert.Equal(t, 1, rule.sendAlertsCalls)
	})
}
