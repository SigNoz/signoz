package alertmanagertypes

import (
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSlackDisablesRedirects(t *testing.T) {
	testCases := []struct {
		name string
		data string
	}{
		{name: "InheritedFromGlobal", data: `{"name":"channel","slack_configs":[{"api_url":"https://a","channel":"#a"}]}`},
		{name: "StoredAsTrue", data: `{"name":"channel","slack_configs":[{"api_url":"https://a","channel":"#a","http_config":{"follow_redirects":true,"enable_http2":true}}]}`},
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
			assert.False(t, receiver.SlackConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}
