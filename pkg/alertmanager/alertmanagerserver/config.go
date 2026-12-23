package alertmanagerserver

import (
	"net/url"
	"time"

	"github.com/prometheus/alertmanager/config"
	commoncfg "github.com/prometheus/common/config"
	"github.com/prometheus/common/model"

	"github.com/SigNoz/signoz/pkg/http/egress"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
)

type Config struct {
	// The URL under which Alertmanager is externally reachable (for example, if Alertmanager is served via a reverse proxy). Used for generating relative and absolute links back to Alertmanager itself.
	// See https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L155C54-L155C249
	ExternalURL *url.URL `mapstructure:"external_url"`

	// GlobalConfig is the global configuration for the alertmanager
	Global alertmanagertypes.GlobalConfig `mapstructure:"global" yaml:"global"`

	// Config of the root node of the routing tree.
	Route alertmanagertypes.RouteConfig `mapstructure:"route"`

	// Configuration for alerts.
	Alerts AlertsConfig `mapstructure:"alerts"`

	// Configuration for silences.
	Silences SilencesConfig `mapstructure:"silences"`

	// Configuration for the notification log.
	NFLog NFLogConfig `mapstructure:"nflog"`

	// Templates is the list of globs from which SigNoz's alertmanager notification
	// templates are loaded (e.g. the email.signoz.html layout). This mirrors the
	// upstream alertmanager `templates` config option (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/config/config.go#L412).
	// The upstream default templates (default.tmpl, email.tmpl) are always loaded
	// from the embedded alertmanager assets, so only SigNoz's own templates are listed here.
	Templates []string `mapstructure:"templates"`

	// Egress controls outbound host/IP restrictions for notification delivery.
	Egress egress.Config `mapstructure:"egress" yaml:"egress"`
}

type AlertsConfig struct {
	// Interval between garbage collection of alerts.
	// See https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L152
	GCInterval time.Duration `mapstructure:"gc_interval"`
}

type SilencesConfig struct {
	// Maximum number of silences, including expired silences. If negative or zero, no limit is set.
	// See https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L150C64-L150C157
	Max int `mapstructure:"max"`

	// Maximum size of the silences in bytes. If negative or zero, no limit is set.
	// See https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L150C64-L150C157
	MaxSizeBytes int `mapstructure:"max_size_bytes"`

	// Interval between garbage collection and snapshotting of the silences. The snapshot will be stored in the state store.
	// The upstream alertmanager config (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L149) has
	// been split between silences and nflog.
	MaintenanceInterval time.Duration `mapstructure:"maintenance_interval"`

	// Retention of the silences.
	Retention time.Duration `mapstructure:"retention"`
}

type NFLogConfig struct {
	// Interval between garbage collection and snapshotting of the notification logs. The snapshot will be stored in the state store.
	// The upstream alertmanager config (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L149) has
	// been split between silences and nflog.
	MaintenanceInterval time.Duration `mapstructure:"maintenance_interval"`

	// Retention of the notification logs.
	Retention time.Duration `mapstructure:"retention"`
}

func NewConfig() Config {
	return Config{
		ExternalURL: &url.URL{
			Scheme: "http",
			Host:   "localhost:8080",
		},
		Global: alertmanagertypes.GlobalConfig{
			// Corresponds to the default in upstream (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/config/config.go#L727)
			ResolveTimeout: model.Duration(5 * time.Minute),
			SMTPHello:      "localhost",
			SMTPFrom:       "alertmanager@signoz.io",
			SMTPSmarthost:  config.HostPort{Host: "localhost", Port: "25"},
			SMTPRequireTLS: true,
			// Unlike upstream, redirects are not followed by default.
			HTTPConfig: &commoncfg.HTTPClientConfig{FollowRedirects: false, EnableHTTP2: true},
		},
		Route: alertmanagertypes.RouteConfig{
			GroupByStr:     []string{"alertname"},
			GroupInterval:  5 * time.Minute,
			GroupWait:      30 * time.Second,
			RepeatInterval: 4 * time.Hour,
		},
		// Corresponds to the default in upstream (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L152)
		Alerts: AlertsConfig{
			GCInterval: 30 * time.Minute,
		},
		// Corresponds to the default in upstream (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L149-L151)
		Silences: SilencesConfig{
			Max:                 0,
			MaxSizeBytes:        0,
			MaintenanceInterval: 15 * time.Minute,
			Retention:           120 * time.Hour,
		},
		// MaintenanceInterval corresponds to the default in upstream (https://github.com/prometheus/alertmanager/blob/3b06b97af4d146e141af92885a185891eb79a5b0/cmd/alertmanager/main.go#L149).
		// Retention below 2x the repeat interval drops the entry of a still firing alert, which notifies it again.
		NFLog: NFLogConfig{
			MaintenanceInterval: 15 * time.Minute,
			Retention:           2 * alertmanagertypes.NoRenotifyInterval,
		},
		Templates: []string{"/root/templates/alertmanager/*.gotmpl"},
		Egress:    egress.NewDefaultConfig(),
	}
}

func (cfg Config) Validate() error {
	return cfg.Egress.Validate()
}
