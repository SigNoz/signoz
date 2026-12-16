package alertmanagertypes

import (
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestWebhookDisablesRedirects(t *testing.T) {
	testCases := []struct {
		name string
		data string
	}{
		{name: "InheritedFromGlobal", data: `{"name":"channel","webhook_configs":[{"url":"https://a"}]}`},
		{name: "StoredAsTrue", data: `{"name":"channel","webhook_configs":[{"url":"https://a","http_config":{"follow_redirects":true,"enable_http2":true}}]}`},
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
			assert.False(t, receiver.WebhookConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}

func TestNewChannelFromReceiverWebhookStoresFollowRedirectsFalse(t *testing.T) {
	testCases := []struct {
		name       string
		httpConfig string
	}{
		{name: "True", httpConfig: `{"basic_auth":{"username":"u","password":"p"},"follow_redirects":true}`},
		{name: "False", httpConfig: `{"basic_auth":{"username":"u","password":"p"},"follow_redirects":false}`},
		{name: "Absent", httpConfig: `{"basic_auth":{"username":"u","password":"p"}}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			receiver, err := NewReceiver(`{"name":"hook","webhook_configs":[{"url":"https://a","http_config":` + testCase.httpConfig + `}]}`)
			require.NoError(t, err)

			channel, err := NewChannelFromReceiver(receiver, "1")
			require.NoError(t, err)

			assert.Contains(t, channel.Data, `"follow_redirects":false`)
		})
	}
}

func TestChannelWebhookConfigStoresFollowRedirectsFalse(t *testing.T) {
	testCases := []struct {
		name string
		spec *ChannelWebhookConfig
	}{
		{name: "BasicAuth", spec: &ChannelWebhookConfig{URL: "https://a", Username: "u", Password: "p"}},
		{name: "BearerToken", spec: &ChannelWebhookConfig{URL: "https://a", BearerToken: "t"}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := PostableNotificationChannel{Name: "channel", DisplayName: "channel", Config: ChannelConfig{Kind: ChannelKindWebhook, Spec: testCase.spec}}

			channel, _, err := postable.ToChannel("1")
			require.NoError(t, err)
			assert.Contains(t, channel.Data, `"follow_redirects":false`)
		})
	}
}
