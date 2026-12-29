package alertmanagertypes

import (
	"encoding/json"
	"fmt"
	"testing"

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

func TestIncidentIOChannelToReceiverAppliesFixedDefaults(t *testing.T) {
	var postable PostableNotificationChannel
	require.NoError(t, json.Unmarshal([]byte(fmt.Sprintf(`{"name":"incident","config":{"kind":"incidentio","spec":{"url":%q,"token":"t"}}}`, testIncidentIOURL)), &postable))

	receiver, err := postable.ToReceiver()
	require.NoError(t, err)
	require.Len(t, receiver.IncidentIOConfigs, 1)
	assert.Equal(t, DefaultIncidentIOTitleTemplate, receiver.IncidentIOConfigs[0].Title)
	assert.Equal(t, DefaultIncidentIODescriptionTemplate, receiver.IncidentIOConfigs[0].Description)
}

func TestIncidentIOChannelRejectsRemovedFields(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "Title", spec: fmt.Sprintf(`{"url":%q,"token":"t","title":"Alert"}`, testIncidentIOURL)},
		{name: "Description", spec: fmt.Sprintf(`{"url":%q,"token":"t","description":"body"}`, testIncidentIOURL)},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var spec ChannelIncidentIOConfig
			assert.Error(t, json.Unmarshal([]byte(testCase.spec), &spec))
		})
	}
}
