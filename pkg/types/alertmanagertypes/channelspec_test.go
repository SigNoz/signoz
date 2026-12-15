package alertmanagertypes

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func TestChannelConfigErrIfEgressInvalid(t *testing.T) {
	testCases := []struct {
		name         string
		config       ChannelConfig
		expectedURLs []string
		expectedErr  error
	}{
		{
			name: "Webhook_ChecksURL",
			config: ChannelConfig{
				Kind: ChannelKindWebhook,
				Spec: &ChannelWebhookConfig{URL: "https://hooks.example.com/alert"},
			},
			expectedURLs: []string{"https://hooks.example.com/alert"},
		},
		{
			name: "Slack_ChecksAPIURL",
			config: ChannelConfig{
				Kind: ChannelKindSlack,
				Spec: &ChannelSlackConfig{APIURL: "https://hooks.slack.com/services/T1/B1/tok"},
			},
			expectedURLs: []string{"https://hooks.slack.com/services/T1/B1/tok"},
		},
		{
			name: "GoogleChat_ChecksWebhookURL",
			config: ChannelConfig{
				Kind: ChannelKindGoogleChat,
				Spec: &ChannelGoogleChatConfig{WebhookURL: "https://chat.googleapis.com/v1/spaces/x/messages"},
			},
			expectedURLs: []string{"https://chat.googleapis.com/v1/spaces/x/messages"},
		},
		{
			name: "MSTeams_ChecksWebhookURL",
			config: ChannelConfig{
				Kind: ChannelKindMSTeams,
				Spec: &ChannelMSTeamsConfig{WebhookURL: "https://teams.example.com/webhook"},
			},
			expectedURLs: []string{"https://teams.example.com/webhook"},
		},
		{
			name: "IncidentIO_ChecksURL",
			config: ChannelConfig{
				Kind: ChannelKindIncidentIO,
				Spec: &ChannelIncidentIOConfig{URL: "https://api.incident.io/v2/alert_events/http/src", Token: "tok"},
			},
			expectedURLs: []string{"https://api.incident.io/v2/alert_events/http/src"},
		},
		{
			name: "Jira_ChecksSite",
			config: ChannelConfig{
				Kind: ChannelKindJira,
				Spec: &ChannelJiraConfig{Site: "https://acme.atlassian.net"},
			},
			expectedURLs: []string{"https://acme.atlassian.net"},
		},
		{
			name: "Pagerduty_WithURL_ChecksURL",
			config: ChannelConfig{
				Kind: ChannelKindPagerduty,
				Spec: &ChannelPagerdutyConfig{RoutingKey: "rk", URL: "https://events.pagerduty.com/v2/enqueue"},
			},
			expectedURLs: []string{"https://events.pagerduty.com/v2/enqueue"},
		},
		{
			name: "Pagerduty_EmptyURL_SkipsCheck",
			config: ChannelConfig{
				Kind: ChannelKindPagerduty,
				Spec: &ChannelPagerdutyConfig{RoutingKey: "rk"},
			},
			expectedURLs: nil,
		},
		{
			name: "Opsgenie_WithAPIURL_ChecksAPIURL",
			config: ChannelConfig{
				Kind: ChannelKindOpsgenie,
				Spec: &ChannelOpsgenieConfig{APIKey: "ak", APIURL: "https://api.eu.opsgenie.com/"},
			},
			expectedURLs: []string{"https://api.eu.opsgenie.com/"},
		},
		{
			name: "Opsgenie_EmptyAPIURL_SkipsCheck",
			config: ChannelConfig{
				Kind: ChannelKindOpsgenie,
				Spec: &ChannelOpsgenieConfig{APIKey: "ak"},
			},
			expectedURLs: nil,
		},
		{
			name: "Telegram_WithAPIURL_ChecksAPIURL",
			config: ChannelConfig{
				Kind: ChannelKindTelegram,
				Spec: &ChannelTelegramConfig{BotToken: "123:tok", ChatID: 1, APIURL: valuer.UnsetIfEmpty("https://tg.example.com")},
			},
			expectedURLs: []string{"https://tg.example.com"},
		},
		{
			name: "Telegram_UnsetAPIURL_SkipsCheck",
			config: ChannelConfig{
				Kind: ChannelKindTelegram,
				Spec: &ChannelTelegramConfig{BotToken: "123:tok", ChatID: 1},
			},
			expectedURLs: nil,
		},
		{
			name: "Email_SkipsCheck",
			config: ChannelConfig{
				Kind: ChannelKindEmail,
				Spec: &ChannelEmailConfig{To: "ops@example.com"},
			},
			expectedURLs: nil,
		},
		{
			name: "JSMOps_SkipsCheck",
			config: ChannelConfig{
				Kind: ChannelKindJSMOps,
				Spec: &ChannelJSMOpsConfig{APIKey: "ak"},
			},
			expectedURLs: nil,
		},
		{
			name: "Webhook_CheckReturnsError_PropagatesError",
			config: ChannelConfig{
				Kind: ChannelKindWebhook,
				Spec: &ChannelWebhookConfig{URL: "http://169.254.169.254/latest/meta-data/"},
			},
			expectedURLs: []string{"http://169.254.169.254/latest/meta-data/"},
			expectedErr:  errors.NewInvalidInputf(errors.CodeInvalidInput, "denied"),
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var checked []string
			err := testCase.config.ErrIfEgressInvalid(context.Background(), func(_ context.Context, rawURL string) error {
				checked = append(checked, rawURL)
				return testCase.expectedErr
			})
			assert.Equal(t, testCase.expectedURLs, checked)
			if testCase.expectedErr != nil {
				assert.ErrorIs(t, err, testCase.expectedErr)
				return
			}
			require.NoError(t, err)
		})
	}
}
