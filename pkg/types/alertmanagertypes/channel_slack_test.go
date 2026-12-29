package alertmanagertypes

import (
	"encoding/json"
	"testing"

	"github.com/prometheus/alertmanager/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSlackChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(`{"name":"slack","config":{"kind":"slack","spec":{"apiUrl":"https://hooks.slack.com/services/T/B/X"}}}`), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.SlackConfigs, 1)

	slack := receiver.SlackConfigs[0]
	assert.Equal(t, config.DefaultSlackConfig.Title, slack.Title)
	assert.Equal(t, config.DefaultSlackConfig.TitleLink, slack.TitleLink)
	assert.Equal(t, config.DefaultSlackConfig.Text, slack.Text)
	assert.Equal(t, config.DefaultSlackConfig.Color, slack.Color)
	assert.Equal(t, config.DefaultSlackConfig.Pretext, slack.Pretext)
	assert.Equal(t, config.DefaultSlackConfig.Fallback, slack.Fallback)
	assert.Equal(t, config.DefaultSlackConfig.Footer, slack.Footer)
}

func TestSlackChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "Title", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/1","title":"Alert"}`},
		{name: "TitleLink", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/2","titleLink":"https://example.com"}`},
		{name: "Text", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/3","text":"body"}`},
		{name: "Color", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/4","color":"#439FE0"}`},
		{name: "Pretext", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/5","pretext":"above"}`},
		{name: "Fallback", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/6","fallback":"plain"}`},
		{name: "Footer", spec: `{"apiUrl":"https://hooks.slack.com/services/T/B/7","footer":"below"}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelSlackConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}
