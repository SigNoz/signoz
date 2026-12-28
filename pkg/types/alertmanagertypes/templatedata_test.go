package alertmanagertypes

import (
	"testing"

	"github.com/prometheus/alertmanager/template"
	"github.com/stretchr/testify/assert"
)

func TestUserLabels(t *testing.T) {
	testCases := []struct {
		name     string
		labels   template.KV
		expected template.Pairs
	}{
		{
			name:     "Empty",
			labels:   template.KV{},
			expected: template.Pairs{},
		},
		{
			name:     "OnlyInternal",
			labels:   template.KV{"alertname": "High CPU", "ruleId": "019a", "severity": "warning", "nodata": "true"},
			expected: template.Pairs{},
		},
		{
			name:   "Mixed_SortedByName",
			labels: template.KV{"service.name": "payments", "alertname": "Payment errors", "deployment.environment": "prod", "threshold.name": "critical", "team": "checkout"},
			expected: template.Pairs{
				{Name: "deployment.environment", Value: "prod"},
				{Name: "service.name", Value: "payments"},
				{Name: "team", Value: "checkout"},
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.expected, UserLabels(testCase.labels))
		})
	}
}
