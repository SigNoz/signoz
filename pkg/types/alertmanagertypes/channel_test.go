package alertmanagertypes

import (
	"encoding/json"
	"net/url"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/prometheus/alertmanager/config"
	"github.com/prometheus/common/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewConfigFromChannels(t *testing.T) {
	testCases := []struct {
		name              string
		channels          Channels
		expectedRoutes    []map[string]any
		expectedReceivers []map[string]any
	}{
		{
			name: "OneEmailChannel",
			channels: Channels{
				{
					DisplayName: "email-receiver",
					Type:        "email",
					Data:        `{"name":"email-receiver","email_configs":[{"to":"test@example.com"}]}`,
				},
			},
			expectedRoutes: []map[string]any{{"receiver": "email-receiver", "continue": true, "matchers": []any{"ruleId=~\"-1\""}}},
			expectedReceivers: []map[string]any{
				{"name": "default-receiver"},
				{
					"name": "email-receiver",
					"email_configs": []any{map[string]any{
						"send_resolved": false,
						"to":            "test@example.com",
						"smarthost":     "",
						"html":          "{{ template \"email.default.html\" . }}",
						"threading":     map[string]any{},
					}},
				},
			},
		},
		{
			name: "OneSlackChannel",
			channels: Channels{
				{
					DisplayName: "slack-receiver",
					Type:        "slack",
					Data:        `{"name":"slack-receiver","slack_configs":[{"channel":"#alerts","api_url":"https://slack.com/api/test","send_resolved":true}]}`,
				},
			},
			expectedRoutes: []map[string]any{{"receiver": "slack-receiver", "continue": true, "matchers": []any{"ruleId=~\"-1\""}}},
			expectedReceivers: []map[string]any{
				{"name": "default-receiver"},
				{
					"name": "slack-receiver",
					"slack_configs": []any{map[string]any{
						"send_resolved": true,
						"api_url":       "https://slack.com/api/test",
						"channel":       "#alerts",
						"callback_id":   "{{ template \"slack.default.callbackid\" . }}",
						"color":         "{{ if eq .Status \"firing\" }}danger{{ else }}good{{ end }}",
						"fallback":      "{{ template \"slack.default.fallback\" . }}",
						"footer":        "{{ template \"slack.default.footer\" . }}",
						"icon_emoji":    "{{ template \"slack.default.iconemoji\" . }}",
						"icon_url":      "{{ template \"slack.default.iconurl\" . }}",
						"pretext":       "{{ template \"slack.default.pretext\" . }}",
						"text":          "{{ template \"slack.default.text\" . }}",
						"timeout":       float64(0),
						"title":         "{{ template \"slack.default.title\" . }}",
						"title_link":    "{{ template \"slack.default.titlelink\" . }}",
						"username":      "{{ template \"slack.default.username\" . }}",
					}},
				},
			},
		},
		{
			name: "OnePagerdutyChannel",
			channels: Channels{
				{
					DisplayName: "pagerduty-receiver",
					Type:        "pagerduty",
					Data:        `{"name":"pagerduty-receiver","pagerduty_configs":[{"service_key":"test"}]}`,
				},
			},
			expectedRoutes: []map[string]any{{"receiver": "pagerduty-receiver", "continue": true, "matchers": []any{"ruleId=~\"-1\""}}},
			expectedReceivers: []map[string]any{
				{"name": "default-receiver"},
				{
					"name": "pagerduty-receiver",
					"pagerduty_configs": []any{map[string]any{
						"send_resolved": false,
						"service_key":   "test",
						"client":        "{{ template \"pagerduty.default.client\" . }}",
						"client_url":    "{{ template \"pagerduty.default.clientURL\" . }}",
						"description":   "{{ template \"pagerduty.default.description\" .}}",
						"source":        "{{ template \"pagerduty.default.client\" . }}",
						"timeout":       float64(0),
						"details": map[string]any{
							"firing":       "{{ .Alerts.Firing | toJson }}",
							"num_firing":   "{{ .Alerts.Firing | len }}",
							"num_resolved": "{{ .Alerts.Resolved | len }}",
							"resolved":     "{{ .Alerts.Resolved | toJson }}",
						},
					}},
				},
			},
		},
		{
			name: "OnePagerdutyAndOneSlackChannel",
			channels: Channels{
				{
					DisplayName: "pagerduty-receiver",
					Type:        "pagerduty",
					Data:        `{"name":"pagerduty-receiver","pagerduty_configs":[{"service_key":"test"}]}`,
				},
				{
					DisplayName: "slack-receiver",
					Type:        "slack",
					Data:        `{"name":"slack-receiver","slack_configs":[{"channel":"#alerts","api_url":"https://slack.com/api/test","send_resolved":true}]}`,
				},
			},
			expectedRoutes: []map[string]any{{"receiver": "pagerduty-receiver", "continue": true, "matchers": []any{"ruleId=~\"-1\""}}, {"receiver": "slack-receiver", "continue": true, "matchers": []any{"ruleId=~\"-1\""}}},
			expectedReceivers: []map[string]any{
				{"name": "default-receiver"},
				{
					"name": "pagerduty-receiver",
					"pagerduty_configs": []any{map[string]any{
						"send_resolved": false,
						"service_key":   "test",
						"client":        "{{ template \"pagerduty.default.client\" . }}",
						"client_url":    "{{ template \"pagerduty.default.clientURL\" . }}",
						"description":   "{{ template \"pagerduty.default.description\" .}}",
						"source":        "{{ template \"pagerduty.default.client\" . }}",
						"timeout":       float64(0),
						"details": map[string]any{
							"firing":       "{{ .Alerts.Firing | toJson }}",
							"num_firing":   "{{ .Alerts.Firing | len }}",
							"num_resolved": "{{ .Alerts.Resolved | len }}",
							"resolved":     "{{ .Alerts.Resolved | toJson }}",
						},
					}},
				},
				{
					"name": "slack-receiver",
					"slack_configs": []any{map[string]any{
						"send_resolved": true,
						"api_url":       "https://slack.com/api/test",
						"channel":       "#alerts",
						"callback_id":   "{{ template \"slack.default.callbackid\" . }}",
						"color":         "{{ if eq .Status \"firing\" }}danger{{ else }}good{{ end }}",
						"fallback":      "{{ template \"slack.default.fallback\" . }}",
						"footer":        "{{ template \"slack.default.footer\" . }}",
						"icon_emoji":    "{{ template \"slack.default.iconemoji\" . }}",
						"icon_url":      "{{ template \"slack.default.iconurl\" . }}",
						"pretext":       "{{ template \"slack.default.pretext\" . }}",
						"text":          "{{ template \"slack.default.text\" . }}",
						"timeout":       float64(0),
						"title":         "{{ template \"slack.default.title\" . }}",
						"title_link":    "{{ template \"slack.default.titlelink\" . }}",
						"username":      "{{ template \"slack.default.username\" . }}",
					}},
				},
			},
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			c, err := NewConfigFromChannels(
				GlobalConfig{
					ResolveTimeout: model.Duration(5 * time.Minute),
					SMTPHello:      "localhost",
					SMTPFrom:       "alerts@example.com",
					SMTPSmarthost:  config.HostPort{Host: "smtp.example.com", Port: "587"},
					SMTPRequireTLS: true,
				},
				RouteConfig{
					GroupByStr:     []string{"alertname"},
					GroupInterval:  5 * time.Minute,
					GroupWait:      30 * time.Second,
					RepeatInterval: 4 * time.Hour,
				},
				tc.channels,
				"1",
			)
			assert.NoError(t, err)

			routes, err := json.Marshal(c.alertmanagerConfig.Route.Routes)
			assert.NoError(t, err)
			var actualRoutes []map[string]any
			err = json.Unmarshal(routes, &actualRoutes)
			assert.NoError(t, err)
			assert.ElementsMatch(t, tc.expectedRoutes, actualRoutes)

			receivers, err := json.Marshal(c.alertmanagerConfig.Receivers)
			assert.NoError(t, err)
			var actualReceivers []map[string]any
			err = json.Unmarshal(receivers, &actualReceivers)
			assert.NoError(t, err)
			assert.ElementsMatch(t, tc.expectedReceivers, actualReceivers)
		})
	}
}

func TestNewChannelFromReceiver(t *testing.T) {
	testCases := []struct {
		name     string
		receiver config.Receiver
		expected *Channel
		pass     bool
	}{
		{
			name: "InvalidReceiver_OnlyName",
			receiver: config.Receiver{
				Name: "test-receiver",
			},
			expected: nil,
			pass:     false,
		},
		{
			name: "InvalidReceiver_DefaultReceiver",
			receiver: config.Receiver{
				Name: DefaultReceiverName,
			},
			expected: nil,
			pass:     false,
		},
		{
			name: "ValidReceiver_Slack",
			receiver: config.Receiver{
				Name: "test-receiver",
				SlackConfigs: []*config.SlackConfig{
					{
						Channel: "#alerts",
						APIURL:  &config.SecretURL{URL: &url.URL{Scheme: "https", Host: "slack.com", Path: "/api/test"}},
						NotifierConfig: config.NotifierConfig{
							VSendResolved: true,
						},
					},
				},
			},
			expected: &Channel{
				DisplayName: "test-receiver",
				Type:        "slack",
				Data:        `{"name":"test-receiver","slack_configs":[{"send_resolved":true,"api_url":"https://slack.com/api/test","channel":"#alerts","timeout":0}]}`,
			},
			pass: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			receiver := testCase.receiver
			channel, err := NewChannelFromReceiver(&Receiver{Receiver: &receiver}, "1")
			if !testCase.pass {
				assert.Error(t, err)
				return
			}

			assert.NoError(t, err)
			assert.Equal(t, testCase.expected.DisplayName, channel.DisplayName)
			assert.Equal(t, testCase.expected.Type, channel.Type)
			assert.Equal(t, testCase.expected.Data, channel.Data)
		})
	}

}

// Type and Data are derived from the native googlechat_configs field.
func TestNewChannelFromReceiverGoogleChat(t *testing.T) {
	webhookURL, err := url.Parse("https://chat.googleapis.com/v1/spaces/test/messages")
	if err != nil {
		t.Fatal(err)
	}

	receiver := &Receiver{
		Receiver: &config.Receiver{Name: "googlechat-receiver"},
		GoogleChatConfigs: []*GoogleChatReceiverConfig{
			{
				WebhookURL: &config.SecretURL{URL: webhookURL},
				Title:      "Alert",
				Text:       "Body",
			},
		},
	}

	channel, err := NewChannelFromReceiver(receiver, "1")
	assert.NoError(t, err)
	assert.Equal(t, "googlechat-receiver", channel.DisplayName)
	assert.Equal(t, "googlechat", channel.Type)
	assert.JSONEq(t,
		`{"name":"googlechat-receiver","googlechat_configs":[{"send_resolved":false,"webhook_url":"https://chat.googleapis.com/v1/spaces/test/messages","title":"Alert","text":"Body"}]}`,
		channel.Data,
	)
}

func TestNewChannelFromReceiverStoresFollowRedirectsFalse(t *testing.T) {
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

func TestToChannelStoresFollowRedirectsFalse(t *testing.T) {
	testCases := []struct {
		name   string
		config ChannelConfig
	}{
		{
			name:   "WebhookBasicAuth",
			config: ChannelConfig{Kind: ChannelKindWebhook, Spec: &ChannelWebhookConfig{URL: "https://a", Username: "u", Password: "p"}},
		},
		{
			name:   "WebhookBearerToken",
			config: ChannelConfig{Kind: ChannelKindWebhook, Spec: &ChannelWebhookConfig{URL: "https://a", BearerToken: "t"}},
		},
		{
			name: "Jira",
			config: ChannelConfig{Kind: ChannelKindJira, Spec: &ChannelJiraConfig{
				Deployment: JiraDeploymentCloud,
				Site:       "https://acme.atlassian.net",
				Project:    "OPS",
				IssueType:  "Bug",
				Auth:       &ChannelJiraAuth{Email: "a@b.c", APIToken: "t"},
			}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := PostableNotificationChannel{Name: "channel", DisplayName: "channel", Config: testCase.config}

			channel, _, err := postable.ToChannel("1")
			require.NoError(t, err)

			assert.Contains(t, channel.Data, `"follow_redirects":false`)
		})
	}
}

func TestMapChannelNamesToIDs(t *testing.T) {
	slackID := valuer.GenerateUUID()
	pagerID := valuer.GenerateUUID()
	channels := Channels{
		{Identifiable: types.Identifiable{ID: slackID}, DisplayName: "slack"},
		{Identifiable: types.Identifiable{ID: pagerID}, DisplayName: "pager"},
	}

	testCases := []struct {
		name    string
		names   []string
		want    []string
		wantErr bool
	}{
		{name: "AllKnown_IDsInRequestOrder", names: []string{"pager", "slack"}, want: []string{pagerID.StringValue(), slackID.StringValue()}},
		{name: "UnknownName_Errors", names: []string{"slack", "missing"}, wantErr: true},
		{name: "NoNames_Empty", names: nil, want: []string{}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			got, err := MapChannelNamesToIDs(channels, testCase.names)
			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.want, got)
		})
	}
}

func TestMapKnownChannelNamesToIDs(t *testing.T) {
	slackID := valuer.GenerateUUID()
	pagerID := valuer.GenerateUUID()
	channels := Channels{
		{Identifiable: types.Identifiable{ID: slackID}, DisplayName: "slack-alerts"},
		{Identifiable: types.Identifiable{ID: pagerID}, DisplayName: "pager-oncall"},
	}

	testCases := []struct {
		name  string
		names []string
		want  []string
	}{
		{name: "AllKnown_IDsInRequestOrder", names: []string{"pager-oncall", "slack-alerts"}, want: []string{pagerID.StringValue(), slackID.StringValue()}},
		{name: "UnknownName_Skipped", names: []string{"slack-alerts", "deleted-channel"}, want: []string{slackID.StringValue()}},
		{name: "NoNames_Empty", names: nil, want: []string{}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, MapKnownChannelNamesToIDs(channels, testCase.names))
		})
	}
}
