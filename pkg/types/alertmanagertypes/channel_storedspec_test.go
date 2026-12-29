package alertmanagertypes

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestChannelAfterScanRowDropsRemovedSpecFields(t *testing.T) {
	testCases := []struct {
		name       string
		kind       ChannelKind
		storedSpec string
		keptSpec   string
	}{
		{
			name:       "Slack",
			kind:       ChannelKindSlack,
			storedSpec: `{"apiUrl":"https://hooks.slack.com/services/T/B/X","channel":"#alerts","title":"t","titleLink":"l","text":"x","color":"c","pretext":"p","fallback":"f","footer":"o"}`,
			keptSpec:   `{"apiUrl":"https://hooks.slack.com/services/T/B/X","channel":"#alerts"}`,
		},
		{
			name:       "Pagerduty",
			kind:       ChannelKindPagerduty,
			storedSpec: `{"routingKey":"pd-key","component":"api","severity":"critical","clientUrl":"https://example.com","details":{"env":"prod"}}`,
			keptSpec:   `{"routingKey":"pd-key","component":"api"}`,
		},
		{
			name:       "Opsgenie",
			kind:       ChannelKindOpsgenie,
			storedSpec: `{"apiKey":"og-key","source":"signoz","message":"m","description":"d","priority":"P1"}`,
			keptSpec:   `{"apiKey":"og-key","source":"signoz"}`,
		},
		{
			name:       "JSMOps",
			kind:       ChannelKindJSMOps,
			storedSpec: `{"apiKey":"jsm-key","tags":"a,b","message":"m","description":"d","priority":"P1"}`,
			keptSpec:   `{"apiKey":"jsm-key","tags":"a,b"}`,
		},
		{
			name:       "Telegram",
			kind:       ChannelKindTelegram,
			storedSpec: `{"botToken":"123456:tok","chatId":42,"title":"t","message":"m"}`,
			keptSpec:   `{"botToken":"123456:tok","chatId":42}`,
		},
		{
			name:       "IncidentIO",
			kind:       ChannelKindIncidentIO,
			storedSpec: `{"url":"https://api.incident.io/v2/alert_events/http/01ABCDEF","token":"inc-token","title":"t","description":"d"}`,
			keptSpec:   `{"url":"https://api.incident.io/v2/alert_events/http/01ABCDEF","token":"inc-token"}`,
		},
		{
			name:       "GoogleChat",
			kind:       ChannelKindGoogleChat,
			storedSpec: `{"webhookUrl":"https://chat.googleapis.com/v1/spaces/A/messages","title":"t","text":"x"}`,
			keptSpec:   `{"webhookUrl":"https://chat.googleapis.com/v1/spaces/A/messages"}`,
		},
		{
			name:       "MSTeams",
			kind:       ChannelKindMSTeams,
			storedSpec: `{"webhookUrl":"https://teams.example.com/hook","title":"t","text":"x"}`,
			keptSpec:   `{"webhookUrl":"https://teams.example.com/hook"}`,
		},
		{
			name:       "Jira",
			kind:       ChannelKindJira,
			storedSpec: `{"deployment":"cloud","site":"https://acme.atlassian.net","project":"OPS","issueType":"Task","auth":{"email":"e@acme.com","apiToken":"t"},"summary":"s","description":"d"}`,
			keptSpec:   `{"deployment":"cloud","site":"https://acme.atlassian.net","project":"OPS","issueType":"Task","auth":{"email":"e@acme.com","apiToken":"t"}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			channel := Channel{DisplayName: testCase.name, Type: testCase.kind.StringValue(), StoredSpec: testCase.storedSpec}
			require.NoError(t, channel.AfterScanRow(context.Background()))

			expected, _ := buildEmptyChannelSpecForKind(testCase.kind)
			require.NoError(t, json.Unmarshal([]byte(testCase.keptSpec), expected))
			assert.Equal(t, expected, channel.Spec)
		})
	}
}

func TestChannelAfterScanRowRejectsMalformedSpec(t *testing.T) {
	channel := Channel{DisplayName: "broken", Type: ChannelKindSlack.StringValue(), StoredSpec: `{"apiUrl":`}
	assert.Error(t, channel.AfterScanRow(context.Background()))
}
