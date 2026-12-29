package alertmanagertypes

import (
	"encoding/json"
	"testing"

	"github.com/prometheus/alertmanager/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMSTeamsChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(`{"name":"teams","config":{"kind":"msteams","spec":{"webhookUrl":"https://teams.example.com/hook"}}}`), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.MSTeamsV2Configs, 1)
	assert.Equal(t, config.DefaultMSTeamsV2Config.Title, receiver.MSTeamsV2Configs[0].Title)
	assert.Equal(t, config.DefaultMSTeamsV2Config.Text, receiver.MSTeamsV2Configs[0].Text)
}

func TestMSTeamsChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "Title", spec: `{"webhookUrl":"https://teams.example.com/title","title":"Alert"}`},
		{name: "Text", spec: `{"webhookUrl":"https://teams.example.com/text","text":"body"}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelMSTeamsConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}
