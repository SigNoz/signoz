package alertmanagertypes

import (
	"encoding/json"
	"strings"
	"testing"
	"text/template"

	"github.com/prometheus/alertmanager/config"
	alertmanagertemplate "github.com/prometheus/alertmanager/template"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPagerdutyChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(`{"name":"pd","config":{"kind":"pagerduty","spec":{"routingKey":"k"}}}`), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.PagerdutyConfigs, 1)

	pagerduty := receiver.PagerdutyConfigs[0]
	assert.Equal(t, DefaultPagerdutySeverityTemplate, pagerduty.Severity)
	assert.Equal(t, config.DefaultPagerdutyConfig.ClientURL, pagerduty.ClientURL)
	assert.Equal(t, config.DefaultPagerdutyDetails, pagerduty.Details)
}

func TestPagerdutyChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "ClientURL", spec: `{"routingKey":"k","clientUrl":"https://example.com"}`},
		{name: "Severity", spec: `{"routingKey":"k","severity":"info"}`},
		{name: "Details", spec: `{"routingKey":"k","details":{"env":"prod"}}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelPagerdutyConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}

func TestDefaultPagerdutySeverityTemplateRenders(t *testing.T) {
	testCases := []struct {
		name     string
		severity string
		expected string
	}{
		{name: "Critical", severity: "critical", expected: "critical"},
		{name: "Warning", severity: "warning", expected: "warning"},
		{name: "Missing", severity: "", expected: ""},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			labels := alertmanagertemplate.KV{}
			if testCase.severity != "" {
				labels["severity"] = testCase.severity
			}
			data := alertmanagertemplate.Data{Alerts: alertmanagertemplate.Alerts{{Labels: labels}}}

			var rendered strings.Builder
			require.NoError(t, template.Must(template.New("").Option("missingkey=zero").Parse(DefaultPagerdutySeverityTemplate)).Execute(&rendered, data))
			assert.Equal(t, testCase.expected, rendered.String())
		})
	}
}
