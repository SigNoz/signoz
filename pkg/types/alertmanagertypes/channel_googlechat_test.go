package alertmanagertypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewReceiverGoogleChatWebhookURL(t *testing.T) {
	cases := []struct {
		name    string
		config  string
		wantErr bool
	}{
		{"valid", `{"name":"gc","googlechat_configs":[{"webhook_url":"https://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t"}]}`, false},
		{"missing webhook_url", `{"name":"gc","googlechat_configs":[{"title":"x"}]}`, true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := NewReceiver(c.config)
			if c.wantErr {
				require.Error(t, err)
			} else {
				require.NoError(t, err)
			}
		})
	}
}

func TestGoogleChatChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(`{"name":"gchat","config":{"kind":"googlechat","spec":{"webhookUrl":"https://chat.googleapis.com/v1/spaces/A/messages?key=k&token=t"}}}`), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.GoogleChatConfigs, 1)
	assert.Equal(t, DefaultGoogleChatReceiverConfig.Title, receiver.GoogleChatConfigs[0].Title)
	assert.Equal(t, DefaultGoogleChatReceiverConfig.Text, receiver.GoogleChatConfigs[0].Text)
}

func TestGoogleChatChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "Title", spec: `{"webhookUrl":"https://chat.googleapis.com/v1/spaces/B/messages?key=k&token=t","title":"Alert"}`},
		{name: "Text", spec: `{"webhookUrl":"https://chat.googleapis.com/v1/spaces/C/messages?key=k&token=t","text":"body"}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelGoogleChatConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}
