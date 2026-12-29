package ruletypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func ruleBodyWithThreshold(threshold string) string {
	return `{
		"alert": "ChannelRule",
		"alertType": "METRIC_BASED_ALERT",
		"ruleType": "threshold_rule",
		"schemaVersion": "v2alpha1",
		"condition": {
			"compositeQuery": {
				"queryType": "builder",
				"queries": [{"type": "builder_query", "spec": {"name": "A", "signal": "metrics", "aggregations": [{"metricName": "test_metric", "spaceAggregation": "p50"}], "stepInterval": "5m"}}]
			},
			"thresholds": {"kind": "basic", "spec": [` + threshold + `]},
			"selectedQueryName": "A"
		},
		"evaluation": {"kind": "rolling", "spec": {"evalWindow": "5m", "frequency": "1m"}},
		"notificationSettings": {"renotify": {"enabled": true, "interval": "4h", "alertStates": ["firing"]}}
	}`
}

func TestPostableRule_DecodeStrict_Channels(t *testing.T) {
	testCases := []struct {
		name     string
		body     string
		channels []string
		wantErr  bool
	}{
		{
			name:     "ExactKey_Bound",
			body:     ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1", "channels": ["allowed"]}`),
			channels: []string{"allowed"},
		},
		{
			name:    "DuplicateChannels_Rejected",
			body:    ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1", "channels": ["allowed"], "channels": ["forbidden"]}`),
			wantErr: true,
		},
		{
			name:     "CaseVariantChannels_ExactKeyWins",
			body:     ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1", "channels": ["allowed"], "CHANNELS": ["forbidden"]}`),
			channels: []string{"allowed"},
		},
		{
			name:     "CaseVariantChannelsAlone_NotBound",
			body:     ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1", "CHANNELS": ["forbidden"]}`),
			channels: []string{},
		},
		{
			name:    "CaseVariantCondition_Rejected",
			body:    `{"CONDITION": {}, ` + ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1"}`)[1:],
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			rule := new(PostableRule)
			err := rule.DecodeStrict(testCase.body)
			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.ElementsMatch(t, testCase.channels, rule.Channels())
		})
	}
}

func TestPostableRule_V1KeepsCaseInsensitiveLastWins(t *testing.T) {
	rule := new(PostableRule)
	body := ruleBodyWithThreshold(`{"name": "critical", "target": 10.0, "matchType": "1", "op": "1", "channels": ["first"], "CHANNELS": ["second"]}`)
	require.NoError(t, json.Unmarshal([]byte(body), rule))

	assert.ElementsMatch(t, []string{"second"}, rule.Channels())
}
