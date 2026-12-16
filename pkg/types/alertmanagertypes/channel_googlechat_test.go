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

func TestGoogleChatFollowsRedirectsOnlyWhenGlobalDoes(t *testing.T) {
	testCases := []struct {
		name                    string
		globalConfig            GlobalConfig
		spec                    ChannelSpec
		expectedFollowRedirects bool
	}{
		{
			name:                    "GlobalDefault",
			globalConfig:            GlobalConfig{},
			spec:                    &ChannelGoogleChatConfig{WebhookURL: "https://a"},
			expectedFollowRedirects: false,
		},
		{
			name:                    "GlobalEnabled",
			globalConfig:            GlobalConfig{HTTPConfig: &commoncfg.HTTPClientConfig{FollowRedirects: true, EnableHTTP2: true}},
			spec:                    &ChannelGoogleChatConfig{WebhookURL: "https://a"},
			expectedFollowRedirects: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := PostableNotificationChannel{Name: "channel", DisplayName: "channel", Config: ChannelConfig{Kind: ChannelKindGoogleChat, Spec: testCase.spec}}
			receiver, err := postable.ToReceiver()
			require.NoError(t, err)

			cfg, err := NewDefaultConfig(testCase.globalConfig, RouteConfig{GroupInterval: time.Minute, GroupWait: time.Minute, RepeatInterval: time.Minute}, "1")
			require.NoError(t, err)
			require.NoError(t, cfg.CreateReceiverV2(receiver))

			resolved, err := cfg.Resolved()
			require.NoError(t, err)
			resolvedReceiver, err := resolved.GetReceiver("channel")
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedFollowRedirects, resolvedReceiver.GoogleChatConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}
