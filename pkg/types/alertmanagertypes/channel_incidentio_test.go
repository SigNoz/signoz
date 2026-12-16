package alertmanagertypes

import (
	"fmt"
	"testing"
	"time"

	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const testIncidentIOURL = "https://api.incident.io/v2/alert_events/http/01M0D1JNVBGBGVTWX053EM12XV"

func TestIncidentIOReceiverConfigDefaults(t *testing.T) {
	r, err := NewReceiver(fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":"tok-123"}]}`, testIncidentIOURL))
	require.NoError(t, err)
	require.Len(t, r.IncidentIOConfigs, 1)

	c := r.IncidentIOConfigs[0]
	assert.Equal(t, testIncidentIOURL, c.URL)
	assert.Equal(t, "tok-123", string(c.Token))
	assert.Equal(t, DefaultIncidentIOTitleTemplate, c.Title)
	assert.Equal(t, DefaultIncidentIODescriptionTemplate, c.Description)
	assert.False(t, c.SendResolved()) // default off when omitted, like other channels

	ch, err := NewChannelFromReceiver(r, "org-1")
	require.NoError(t, err)
	assert.Equal(t, "incidentio", ch.Type)
}

func TestIncidentIOReceiverConfigOverrides(t *testing.T) {
	r, err := NewReceiver(fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":"k","title":"t","description":"d","send_resolved":true}]}`, testIncidentIOURL))
	require.NoError(t, err)
	require.Len(t, r.IncidentIOConfigs, 1)

	c := r.IncidentIOConfigs[0]
	assert.Equal(t, testIncidentIOURL, c.URL)
	assert.Equal(t, "t", c.Title)
	assert.Equal(t, "d", c.Description)
	assert.True(t, c.SendResolved())
}

func TestIncidentIOReceiverConfigValidation(t *testing.T) {
	cases := []struct {
		name string
		json string
	}{
		{"missing url", `{"name":"incio","incidentio_configs":[{"token":"k"}]}`},
		{"missing token", fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s"}]}`, testIncidentIOURL)},
		{"bearer prefixed token", fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":"Bearer tok-123"}]}`, testIncidentIOURL)},
		{"lowercase bearer prefixed token", fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":"bearer tok-123"}]}`, testIncidentIOURL)},
		{"bearer only token", fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":"Bearer"}]}`, testIncidentIOURL)},
		{"whitespace around token", fmt.Sprintf(`{"name":"incio","incidentio_configs":[{"url":"%s","token":" tok-123 "}]}`, testIncidentIOURL)},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := NewReceiver(c.json)
			assert.Error(t, err)
		})
	}
}

func TestIncidentIODisablesRedirects(t *testing.T) {
	testCases := []struct {
		name string
		data string
	}{
		{name: "InheritedFromGlobal", data: `{"name":"channel","incidentio_configs":[{"url":"https://a","token":"t"}]}`},
		{name: "StoredAsTrue", data: `{"name":"channel","incidentio_configs":[{"url":"https://a","token":"t","http_config":{"follow_redirects":true,"enable_http2":true}}]}`},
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
			assert.False(t, receiver.IncidentIOConfigs[0].HTTPConfig.FollowRedirects)
		})
	}
}
