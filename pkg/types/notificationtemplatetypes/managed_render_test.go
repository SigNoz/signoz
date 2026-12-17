package notificationtemplatetypes

import (
	"context"
	"log/slog"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagertemplate"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/prometheus/alertmanager/types"
	"github.com/prometheus/common/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestManagedTemplatesRender(t *testing.T) {
	tmpl, err := alertmanagertypes.FromGlobs([]string{})
	require.NoError(t, err)
	templater := alertmanagertemplate.New(tmpl, slog.New(slog.DiscardHandler))

	testCases := []struct {
		name     string
		mutate   func(alert *types.Alert)
		contains string
	}{
		{
			name:     "Firing",
			mutate:   func(alert *types.Alert) {},
			contains: "**Payment errors** (critical) is firing.",
		},
		{
			name: "Recovering",
			mutate: func(alert *types.Alert) {
				alert.Annotations[ruletypes.AnnotationIsRecovering] = "true"
			},
			contains: "**Payment errors** (critical) is recovering.",
		},
		{
			name: "Resolved",
			mutate: func(alert *types.Alert) {
				alert.EndsAt = time.Now().Add(-time.Minute)
			},
			contains: "**Payment errors** (critical) has resolved.",
		},
		{
			name: "MissingData",
			mutate: func(alert *types.Alert) {
				alert.Labels[ruletypes.LabelNoData] = "true"
			},
			contains: "**Payment errors** (critical) is not receiving data.",
		},
	}

	for _, template := range NewManagedNotificationTemplates(valuer.GenerateUUID(), time.Now()) {
		for _, testCase := range testCases {
			t.Run(template.Name+"_"+testCase.name, func(t *testing.T) {
				alert := &types.Alert{Alert: model.Alert{
					Labels: model.LabelSet{
						ruletypes.LabelAlertName:     "Payment errors",
						ruletypes.LabelSeverityName:  "critical",
						ruletypes.LabelThresholdName: "critical",
						ruletypes.LabelRuleID:        "019a4c2e",
						ruletypes.LabelRuleSource:    "https://signoz.example.com/alerts/overview?ruleId=019a4c2e",
						"service.name":               "payments",
					},
					Annotations: model.LabelSet{
						ruletypes.AnnotationValue:                 "1240",
						ruletypes.AnnotationThresholdValue:        "1000",
						ruletypes.AnnotationRecoveryThreshold:     "800",
						alertmanagertypes.AnnotationRelatedLogs:   "https://signoz.example.com/logs",
						alertmanagertypes.AnnotationRelatedTraces: "https://signoz.example.com/traces",
						ruletypes.AnnotationRelatedExceptions:     "https://signoz.example.com/exceptions",
					},
					StartsAt: time.Now().Add(-12 * time.Minute),
					EndsAt:   time.Now().Add(time.Hour),
				}}
				testCase.mutate(alert)

				result, err := templater.Expand(context.Background(), alertmanagertypes.ExpandRequest{BodyTemplate: template.Body}, []*types.Alert{alert})
				require.NoError(t, err)
				require.Len(t, result.Body, 1)

				body := result.Body[0]
				assert.Contains(t, body, testCase.contains)
				assert.Contains(t, body, "- **service.name:** payments")
				assert.Contains(t, body, "[Open alert](https://signoz.example.com/alerts/overview?ruleId=019a4c2e)")
				assert.NotContains(t, body, "ruleId:")
				assert.NotContains(t, body, "<no value>")
				assert.Empty(t, result.MissingVars)
			})
		}
	}
}
