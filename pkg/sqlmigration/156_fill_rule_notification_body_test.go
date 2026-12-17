package sqlmigration

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestFillNotificationBody(t *testing.T) {
	defaultBody := func(alertType string) (string, bool) {
		bodies := map[string]string{"LOGS_BASED_ALERT": "**$rule.name** is firing. <logs>"}
		body, ok := bodies[alertType]
		return body, ok
	}

	testCases := []struct {
		name     string
		data     string
		expected string
		changed  bool
	}{
		{
			name:     "NoBody_FillsDefault_KeepsOtherKeysAsStored",
			data:     `{"alertType":"LOGS_BASED_ALERT","condition":{"query":"a < b"},"notificationSettings":{"groupBy":["service.name"]}}`,
			expected: `{"alertType":"LOGS_BASED_ALERT","condition":{"query":"a < b"},"notificationSettings":{"groupBy":["service.name"],"notificationBody":"**$rule.name** is firing. <logs>"}}`,
			changed:  true,
		},
		{
			name:     "NoNotificationSettings_FillsDefault",
			data:     `{"alertType":"LOGS_BASED_ALERT"}`,
			expected: `{"alertType":"LOGS_BASED_ALERT","notificationSettings":{"notificationBody":"**$rule.name** is firing. <logs>"}}`,
			changed:  true,
		},
		{
			name:     "BlankBody_FillsDefault",
			data:     `{"alertType":"LOGS_BASED_ALERT","notificationSettings":{"notificationBody":"  "}}`,
			expected: `{"alertType":"LOGS_BASED_ALERT","notificationSettings":{"notificationBody":"**$rule.name** is firing. <logs>"}}`,
			changed:  true,
		},
		{
			name:     "OwnBody_Kept",
			data:     `{"alertType":"LOGS_BASED_ALERT","notificationSettings":{"notificationBody":"custom"}}`,
			expected: `{"alertType":"LOGS_BASED_ALERT","notificationSettings":{"notificationBody":"custom"}}`,
		},
		{
			name:     "NoDefaultForAlertType_Unchanged",
			data:     `{"alertType":"METRIC_BASED_ALERT","notificationSettings":{}}`,
			expected: `{"alertType":"METRIC_BASED_ALERT","notificationSettings":{}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			data, changed, err := fillNotificationBody(testCase.data, defaultBody)
			require.NoError(t, err)
			assert.Equal(t, testCase.changed, changed)
			assert.JSONEq(t, testCase.expected, data)
			if changed {
				assert.NotContains(t, data, `\u003c`)
			}
		})
	}

	_, _, err := fillNotificationBody(`not json`, defaultBody)
	assert.Error(t, err)
}
