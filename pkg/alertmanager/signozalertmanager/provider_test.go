package signozalertmanager

import (
	"context"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagerserver"
	"github.com/SigNoz/signoz/pkg/alertmanager/nfmanager/nfmanagertest"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/http/egress"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func newTestProvider(t *testing.T) *provider {
	t.Helper()
	ss := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherEqual)
	cfg := alertmanager.Config{
		Provider: "signoz",
		Signoz: alertmanager.Signoz{
			Config: alertmanagerserver.NewConfig(),
		},
	}
	p, err := New(factorytest.NewSettings(), cfg, ss, nil, nfmanagertest.NewMock(), nil)
	require.NoError(t, err)
	return p
}

func TestProviderChannelEgressValidation(t *testing.T) {
	testCases := []struct {
		name         string
		url          string
		expectedCode errors.Code
		skipV1New    bool
	}{
		{
			name:         "LoopbackIPv4_Denied",
			url:          "http://127.0.0.1:8123/",
			expectedCode: egress.ErrCodeDenied,
		},
		{
			name:         "CloudMetadata_Denied",
			url:          "http://169.254.169.254/latest/meta-data/",
			expectedCode: egress.ErrCodeDenied,
		},
		{
			name:         "PrivateRFC1918_Denied",
			url:          "http://10.0.0.5:8080/hook",
			expectedCode: egress.ErrCodeDenied,
		},
		{
			name:         "UnsupportedScheme_Rejected",
			url:          "file:///etc/passwd",
			expectedCode: egress.ErrCodeInvalid,
			skipV1New:    true,
		},
	}

	p := newTestProvider(t)
	ctx := context.Background()
	orgID := valuer.GenerateUUID().StringValue()
	channelID := valuer.GenerateUUID()

	for _, testCase := range testCases {
		t.Run("V2Create_"+testCase.name, func(t *testing.T) {
			postable := alertmanagertypes.PostableNotificationChannel{
				Name:        "ch-create",
				DisplayName: "ch-create",
				Config: alertmanagertypes.ChannelConfig{
					Kind: alertmanagertypes.ChannelKindWebhook,
					Spec: &alertmanagertypes.ChannelWebhookConfig{URL: testCase.url},
				},
			}
			ch, err := p.CreateNotificationChannel(ctx, orgID, postable)
			require.Error(t, err)
			assert.Nil(t, ch)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})

		t.Run("V2Update_"+testCase.name, func(t *testing.T) {
			updatable := alertmanagertypes.UpdatableNotificationChannel{
				Config: alertmanagertypes.ChannelConfig{
					Kind: alertmanagertypes.ChannelKindWebhook,
					Spec: &alertmanagertypes.ChannelWebhookConfig{URL: testCase.url},
				},
			}
			ch, err := p.UpdateNotificationChannel(ctx, orgID, channelID, updatable)
			require.Error(t, err)
			assert.Nil(t, ch)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})

		t.Run("V2Test_"+testCase.name, func(t *testing.T) {
			testable := alertmanagertypes.TestableNotificationChannel{
				Config: alertmanagertypes.ChannelConfig{
					Kind: alertmanagertypes.ChannelKindWebhook,
					Spec: &alertmanagertypes.ChannelWebhookConfig{URL: testCase.url},
				},
			}
			err := p.TestNotificationChannel(ctx, orgID, testable)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})

		if testCase.skipV1New {
			continue
		}

		t.Run("V1Create_"+testCase.name, func(t *testing.T) {
			receiver, err := alertmanagertypes.NewReceiver(`{"name":"ch-v1","webhook_configs":[{"url":"` + testCase.url + `"}]}`)
			require.NoError(t, err)
			ch, err := p.CreateChannel(ctx, orgID, receiver)
			require.Error(t, err)
			assert.Nil(t, ch)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})

		t.Run("V1Test_"+testCase.name, func(t *testing.T) {
			receiver, err := alertmanagertypes.NewReceiver(`{"name":"ch-v1-test","webhook_configs":[{"url":"` + testCase.url + `"}]}`)
			require.NoError(t, err)
			err = p.TestReceiver(ctx, orgID, receiver)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})
	}
}

func TestProviderTestReceiver_UnsupportedReceiver_Rejected(t *testing.T) {
	testCases := []struct {
		name         string
		receiver     string
		expectedCode errors.Code
	}{
		{
			name:         "MultipleNotifiers",
			receiver:     `{"name":"ch-multiple","webhook_configs":[{"url":"https://one.example.com"},{"url":"https://two.example.com"}]}`,
			expectedCode: alertmanagertypes.ErrCodeAlertmanagerChannelInvalid,
		},
		{
			name:         "WebhookWithProxyURL",
			receiver:     `{"name":"ch-proxy","webhook_configs":[{"url":"https://hooks.example.com","http_config":{"proxy_url":"https://proxy.example.com"}}]}`,
			expectedCode: alertmanagertypes.ErrCodeAlertmanagerChannelInvalid,
		},
		{
			name:         "UnsupportedNotifier",
			receiver:     `{"name":"ch-discord","discord_configs":[{"webhook_url":"https://discord.example.com"}]}`,
			expectedCode: alertmanagertypes.ErrCodeChannelUnsupportedKind,
		},
	}

	provider := newTestProvider(t)
	orgID := valuer.GenerateUUID().StringValue()

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			receiver, err := alertmanagertypes.NewReceiver(testCase.receiver)
			require.NoError(t, err)

			err = provider.TestReceiver(context.Background(), orgID, receiver)
			require.Error(t, err)
			assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
			assert.True(t, errors.Asc(err, testCase.expectedCode))
		})
	}
}
