package alertmanagertypes

import (
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestWebhookFollowsRedirectsOnlyWhenGlobalDoes(t *testing.T) {
	testCases := []struct {
		name                    string
		globalConfig            GlobalConfig
		spec                    ChannelSpec
		expectedFollowRedirects bool
	}{
		{
			name:                    "GlobalDefault",
			globalConfig:            GlobalConfig{},
			spec:                    &ChannelWebhookConfig{URL: "https://a"},
			expectedFollowRedirects: false,
		},
		{
			name:                    "GlobalEnabled",
			globalConfig:            GlobalConfig{HTTPConfig: &commoncfg.HTTPClientConfig{FollowRedirects: true, EnableHTTP2: true}},
			spec:                    &ChannelWebhookConfig{URL: "https://a"},
			expectedFollowRedirects: true,
		},
		{
			name:                    "GlobalDefaultWithAuth",
			globalConfig:            GlobalConfig{},
			spec:                    &ChannelWebhookConfig{URL: "https://a", Username: "u", Password: "p"},
			expectedFollowRedirects: false,
		},
		{
			name:                    "GlobalEnabledWithAuth",
			globalConfig:            GlobalConfig{HTTPConfig: &commoncfg.HTTPClientConfig{FollowRedirects: true, EnableHTTP2: true}},
			spec:                    &ChannelWebhookConfig{URL: "https://a", Username: "u", Password: "p"},
			expectedFollowRedirects: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := PostableNotificationChannel{Name: "channel", DisplayName: "channel", Config: ChannelConfig{Kind: ChannelKindWebhook, Spec: testCase.spec}}
			receiver, err := postable.ToReceiver()
			require.NoError(t, err)

			cfg, err := NewDefaultConfig(testCase.globalConfig, RouteConfig{GroupInterval: time.Minute, GroupWait: time.Minute, RepeatInterval: time.Minute}, "1")
			require.NoError(t, err)
			require.NoError(t, cfg.CreateReceiverV2(receiver))

			resolved, err := cfg.Resolved()
			require.NoError(t, err)
			resolvedReceiver, err := resolved.GetReceiver("channel")
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedFollowRedirects, resolvedReceiver.WebhookConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}

func TestWebhookStoredWithFollowRedirectsTrueUsesGlobal(t *testing.T) {
	channels := Channels{{DisplayName: "channel", Data: `{"name":"channel","webhook_configs":[{"url":"https://a","http_config":{"basic_auth":{"username":"u","password":"p"},"follow_redirects":true,"enable_http2":true}}]}`}}

	cfg, err := NewConfigFromChannels(GlobalConfig{}, RouteConfig{GroupInterval: time.Minute, GroupWait: time.Minute, RepeatInterval: time.Minute}, channels, "1")
	require.NoError(t, err)

	resolved, err := cfg.Resolved()
	require.NoError(t, err)
	receiver, err := resolved.GetReceiver("channel")
	require.NoError(t, err)
	assert.False(t, receiver.WebhookConfigs[0].HTTPConfig.FollowRedirects)
}

func TestChannelWebhookConfigStoresFollowRedirectsFalse(t *testing.T) {
	testCases := []struct {
		name string
		spec ChannelSpec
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
