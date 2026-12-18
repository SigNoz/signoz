package alertmanagernotify

import (
	"log/slog"
	"slices"

	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/email"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/googlechat"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/incidentio"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/jira"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/jsmops"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/msteamsv2"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/opsgenie"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/pagerduty"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/slack"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/telegram"
	"github.com/SigNoz/signoz/pkg/alertmanager/alertmanagernotify/webhook"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/prometheus/alertmanager/config/receiver"
	"github.com/prometheus/alertmanager/notify"
	"github.com/prometheus/alertmanager/template"
	"github.com/prometheus/alertmanager/types"
	commoncfg "github.com/prometheus/common/config"
)

var customNotifierIntegrations = []string{
	webhook.Integration,
	email.Integration,
	pagerduty.Integration,
	opsgenie.Integration,
	slack.Integration,
	msteamsv2.Integration,
	googlechat.Integration,
	jira.Integration,
	jsmops.Integration,
	incidentio.Integration,
	telegram.Integration,
}

func NewReceiverIntegrationsFunc(httpOpts ...commoncfg.HTTPClientOption) alertmanagertypes.ReceiverIntegrationsFunc {
	return func(nc *alertmanagertypes.Receiver, tmpl *template.Template, logger *slog.Logger, templater alertmanagertypes.Templater) ([]notify.Integration, error) {
		return NewReceiverIntegrations(nc, tmpl, logger, templater, httpOpts...)
	}
}

func NewReceiverIntegrations(nc *alertmanagertypes.Receiver, tmpl *template.Template, logger *slog.Logger, templater alertmanagertypes.Templater, httpOpts ...commoncfg.HTTPClientOption) ([]notify.Integration, error) {
	upstreamIntegrations, err := receiver.BuildReceiverIntegrations(*nc.Receiver, tmpl, logger, httpOpts...)
	if err != nil {
		return nil, err
	}

	var (
		errs         types.MultiError
		integrations []notify.Integration
		add          = func(name string, i int, rs notify.ResolvedSender, f func(l *slog.Logger) (notify.Notifier, error)) {
			n, err := f(logger.With(slog.String("integration", name)))
			if err != nil {
				errs.Add(err)
				return
			}
			integrations = append(integrations, notify.NewIntegration(n, rs, name, i, nc.Name))
		}
	)

	for _, integration := range upstreamIntegrations {
		// skip upstream integration if we support custom integration for it
		if !slices.Contains(customNotifierIntegrations, integration.Name()) {
			integrations = append(integrations, integration)
		}
	}

	for i, c := range nc.WebhookConfigs {
		add(webhook.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) { return webhook.New(c, tmpl, l, templater, httpOpts...) })
	}
	for i, c := range nc.EmailConfigs {
		add(email.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return email.New(c, tmpl, l, templater), nil
		})
	}
	for i, c := range nc.PagerdutyConfigs {
		add(pagerduty.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return pagerduty.New(c, tmpl, l, templater, httpOpts...)
		})
	}
	for i, c := range nc.OpsGenieConfigs {
		add(opsgenie.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return opsgenie.New(c, tmpl, l, templater, false, httpOpts...)
		})
	}
	for i, c := range nc.SlackConfigs {
		add(slack.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) { return slack.New(c, tmpl, l, templater, httpOpts...) })
	}
	for i, c := range nc.MSTeamsV2Configs {
		add(msteamsv2.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return msteamsv2.New(c, tmpl, `{{ template "msteamsv2.default.titleLink" . }}`, l, templater, httpOpts...)
		})
	}
	for i, c := range nc.GoogleChatConfigs {
		add(googlechat.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return googlechat.New(c, tmpl, l, templater, httpOpts...)
		})
	}
	for i, c := range nc.JiraConfigs {
		add(jira.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return jira.New(c, tmpl, l, templater, httpOpts...)
		})
	}
	for i, c := range nc.JSMOpsConfigs {
		add(jsmops.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return jsmops.New(c, tmpl, l, templater, true, httpOpts...)
		})
	}
	for i, c := range nc.IncidentIOConfigs {
		add(incidentio.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return incidentio.New(c, tmpl, l, templater, httpOpts...)
		})
	}
	for i, c := range nc.TelegramConfigs {
		add(telegram.Integration, i, c, func(l *slog.Logger) (notify.Notifier, error) {
			return telegram.New(c, tmpl, l, templater, httpOpts...)
		})
	}

	if errs.Len() > 0 {
		return nil, &errs
	}

	return integrations, nil
}
