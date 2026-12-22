package alertmanagernotify

import (
	"context"
	"crypto/tls"
	"log/slog"
	"reflect"
	"slices"
	"testing"

	"github.com/prometheus/alertmanager/config"
	"github.com/prometheus/alertmanager/notify/test"
	commoncfg "github.com/prometheus/common/config"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagertemplate"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
)

func TestNewReceiverIntegrationsPassesHTTPClientOptionsToEveryChannel(t *testing.T) {
	logger := slog.New(slog.DiscardHandler)
	tmpl := test.CreateTmpl(t)
	templater := alertmanagertemplate.New(tmpl, logger)

	// The default TLS config func rejects this range, so a client builds only when the option replaces that func.
	httpConfig := &commoncfg.HTTPClientConfig{TLSConfig: commoncfg.TLSConfig{MinVersion: commoncfg.TLSVersion(tls.VersionTLS13), MaxVersion: commoncfg.TLSVersion(tls.VersionTLS12)}}
	httpOpt := commoncfg.WithNewTLSConfigFunc(func(context.Context, *commoncfg.TLSConfig, ...commoncfg.TLSConfigOption) (*tls.Config, error) {
		return &tls.Config{MinVersion: tls.VersionTLS12}, nil
	})

	for _, field := range reflect.VisibleFields(reflect.TypeFor[alertmanagertypes.Receiver]()) {
		// Email has no HTTP client, and upstream's Rocket.Chat constructor panics without a token.
		if field.Type.Kind() != reflect.Slice || slices.Contains([]string{"EmailConfigs", "RocketchatConfigs"}, field.Name) {
			continue
		}

		t.Run(field.Name, func(t *testing.T) {
			channel := reflect.New(field.Type.Elem().Elem())
			require.True(t, channel.Elem().FieldByName("HTTPConfig").IsValid())
			channel.Elem().FieldByName("HTTPConfig").Set(reflect.ValueOf(httpConfig))

			receiver := &alertmanagertypes.Receiver{Receiver: &config.Receiver{Name: "test-receiver"}}
			configs := reflect.ValueOf(receiver).Elem().FieldByIndex(field.Index)
			configs.Set(reflect.Append(configs, channel))

			_, err := NewReceiverIntegrations(receiver, tmpl, logger, templater)
			require.Error(t, err)

			_, err = NewReceiverIntegrations(receiver, tmpl, logger, templater, httpOpt)
			assert.NoError(t, err)
		})
	}
}
