package jsmops

import (
	"context"
	"log/slog"
	"net"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagertemplate"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/prometheus/alertmanager/notify"
	"github.com/prometheus/alertmanager/notify/test"
	"github.com/prometheus/alertmanager/types"
	commoncfg "github.com/prometheus/common/config"
	"github.com/prometheus/common/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestToOpsGenieConfig(t *testing.T) {
	c := &alertmanagertypes.JSMOpsReceiverConfig{
		APIKey:      "key-123",
		Message:     "msg",
		Description: "desc",
		Priority:    "P1",
		Tags:        "signoz",
		HTTPConfig:  &commoncfg.HTTPClientConfig{},
	}

	og, err := toOpsGenieConfig(c)
	require.NoError(t, err)

	// Trailing slash is required: the Opsgenie notifier appends "v2/alerts..."
	// with no separator, yielding /jsm/ops/integration/v2/alerts.
	assert.Equal(t, "https://api.atlassian.com/jsm/ops/integration/", og.APIURL.String())
	assert.Equal(t, "key-123", string(og.APIKey))
	assert.Equal(t, "msg", og.Message)
	assert.Equal(t, "desc", og.Description)
	assert.Equal(t, "P1", og.Priority)
	assert.Equal(t, "signoz", og.Tags)
	assert.Equal(t, source, og.Source)
	assert.Same(t, c.HTTPConfig, og.HTTPConfig)
}

func TestToOpsGenieConfigNilHTTPConfig(t *testing.T) {
	og, err := toOpsGenieConfig(&alertmanagertypes.JSMOpsReceiverConfig{APIKey: "k"})
	require.NoError(t, err)
	assert.NotNil(t, og.HTTPConfig)
}

func TestJSMOpsUsesHTTPClientOptions(t *testing.T) {
	tmpl := test.CreateTmpl(t)
	errDial := errors.NewInvalidInputf(errors.CodeInvalidInput, "jsm ops dial refused")

	n, err := New(&alertmanagertypes.JSMOpsReceiverConfig{
		APIKey:     "key-456",
		HTTPConfig: &commoncfg.HTTPClientConfig{},
	}, tmpl, slog.New(slog.DiscardHandler), alertmanagertemplate.New(tmpl, slog.New(slog.DiscardHandler)), true, commoncfg.WithDialContextFunc(func(context.Context, string, string) (net.Conn, error) {
		return nil, errDial
	}))
	require.NoError(t, err)

	_, err = n.Notify(notify.WithGroupKey(context.Background(), "test-jsmops"), &types.Alert{Alert: model.Alert{
		Labels:   model.LabelSet{"alertname": "HighCPU"},
		StartsAt: time.Now(),
		EndsAt:   time.Now().Add(time.Hour),
	}})
	assert.ErrorIs(t, err, errDial)
}
