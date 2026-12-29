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

func TestOpsgenieChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(`{"name":"og","config":{"kind":"opsgenie","spec":{"apiKey":"k"}}}`), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.OpsGenieConfigs, 1)

	opsgenie := receiver.OpsGenieConfigs[0]
	assert.Equal(t, config.DefaultOpsGenieConfig.Message, opsgenie.Message)
	assert.Equal(t, config.DefaultOpsGenieConfig.Description, opsgenie.Description)
	assert.Equal(t, DefaultOpsgeniePriorityTemplate, opsgenie.Priority)
}

func TestOpsgenieChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "Message", spec: `{"apiKey":"k","message":"title"}`},
		{name: "Description", spec: `{"apiKey":"k","description":"body"}`},
		{name: "Priority", spec: `{"apiKey":"k","priority":"P1"}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelOpsgenieConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}

func TestDefaultOpsgeniePriorityTemplateRenders(t *testing.T) {
	testCases := []struct {
		name     string
		severity string
		expected string
	}{
		{name: "Critical", severity: "critical", expected: "P1"},
		{name: "Warning", severity: "warning", expected: "P2"},
		{name: "Info", severity: "info", expected: "P3"},
		{name: "Error", severity: "error", expected: "P4"},
		{name: "Missing", severity: "", expected: "P4"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			labels := alertmanagertemplate.KV{}
			if testCase.severity != "" {
				labels["severity"] = testCase.severity
			}
			data := alertmanagertemplate.Data{Alerts: alertmanagertemplate.Alerts{{Labels: labels}}}

			var rendered strings.Builder
			require.NoError(t, template.Must(template.New("").Option("missingkey=zero").Parse(DefaultOpsgeniePriorityTemplate)).Execute(&rendered, data))
			assert.Equal(t, testCase.expected, rendered.String())
		})
	}
}
