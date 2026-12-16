package alertmanagertypes

import (
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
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

func TestGoogleChatDisablesRedirects(t *testing.T) {
	testCases := []struct {
		name string
		data string
	}{
		{name: "InheritedFromGlobal", data: `{"name":"channel","googlechat_configs":[{"webhook_url":"https://a"}]}`},
		{name: "StoredAsTrue", data: `{"name":"channel","googlechat_configs":[{"webhook_url":"https://a","http_config":{"follow_redirects":true,"enable_http2":true}}]}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			cfg, err := NewConfigFromChannels(
				GlobalConfig{HTTPConfig: &commoncfg.HTTPClientConfig{FollowRedirects: true, EnableHTTP2: true}},
				RouteConfig{GroupInterval: time.Minute, GroupWait: time.Minute, RepeatInterval: time.Minute},
				Channels{{DisplayName: "channel", Data: testCase.data}},
				"1",
			)
			require.NoError(t, err)
			assert.NotContains(t, cfg.StoreableConfig().Config, `"follow_redirects":true`)

			resolved, err := cfg.Resolved()
			require.NoError(t, err)
			receiver, err := resolved.GetReceiver("channel")
			require.NoError(t, err)
			assert.False(t, receiver.GoogleChatConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}
