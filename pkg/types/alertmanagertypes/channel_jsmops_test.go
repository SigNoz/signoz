package alertmanagertypes

import (
	"fmt"
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestJSMOpsReceiverConfigDefaults(t *testing.T) {
	r, err := NewReceiver(`{"name":"jsm","jsmops_configs":[{"api_key":"key-123"}]}`)
	require.NoError(t, err)
	require.Len(t, r.JSMOpsConfigs, 1)

	c := r.JSMOpsConfigs[0]
	assert.Equal(t, "key-123", string(c.APIKey))
	assert.Equal(t, DefaultJSMOpsMessageTemplate, c.Message)
	assert.Equal(t, DefaultJSMOpsDescriptionTemplate, c.Description)
	assert.Equal(t, "signoz", c.Tags)
	assert.False(t, c.SendResolved()) // default off when omitted, like other channels

	ch, err := NewChannelFromReceiver(r, "org-1")
	require.NoError(t, err)
	assert.Equal(t, "jsmops", ch.Type)
}

func TestJSMOpsReceiverConfigOverrides(t *testing.T) {
	r, err := NewReceiver(`{"name":"jsm","jsmops_configs":[{"api_key":"k","message":"m","description":"d","priority":"P1","tags":"a,b","send_resolved":true}]}`)
	require.NoError(t, err)
	require.Len(t, r.JSMOpsConfigs, 1)

	c := r.JSMOpsConfigs[0]
	assert.Equal(t, "m", c.Message)
	assert.Equal(t, "d", c.Description)
	assert.Equal(t, "P1", c.Priority)
	assert.Equal(t, "a,b", c.Tags)
	assert.True(t, c.SendResolved())
}

func TestJSMOpsReceiverConfigSendResolved(t *testing.T) {
	withSendResolved := func(v bool) string {
		return fmt.Sprintf(`{"name":"jsm","jsmops_configs":[{"api_key":"k","send_resolved":%t}]}`, v)
	}
	on, err := NewReceiver(withSendResolved(true))
	require.NoError(t, err)
	require.Len(t, on.JSMOpsConfigs, 1)
	assert.True(t, on.JSMOpsConfigs[0].SendResolved())

	off, err := NewReceiver(withSendResolved(false))
	require.NoError(t, err)
	require.Len(t, off.JSMOpsConfigs, 1)
	assert.False(t, off.JSMOpsConfigs[0].SendResolved())
}

func TestJSMOpsReceiverConfigValidation(t *testing.T) {
	cases := []struct {
		name string
		json string
	}{
		{"missing api_key", `{"name":"jsm","jsmops_configs":[{"message":"m"}]}`},
		{"empty api_key", `{"name":"jsm","jsmops_configs":[{"api_key":""}]}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := NewReceiver(c.json)
			assert.Error(t, err)
		})
	}
}

func TestJSMOpsDisablesRedirects(t *testing.T) {
	testCases := []struct {
		name string
		data string
	}{
		{name: "InheritedFromGlobal", data: `{"name":"channel","jsmops_configs":[{"api_key":"k"}]}`},
		{name: "StoredAsTrue", data: `{"name":"channel","jsmops_configs":[{"api_key":"k","http_config":{"follow_redirects":true,"enable_http2":true}}]}`},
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
			assert.False(t, receiver.JSMOpsConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}
