package alertmanagertypes

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"reflect"
	"regexp"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/uptrace/bun"
)

var (
	ErrCodeAlertmanagerChannelNotFound      = errors.MustNewCode("alertmanager_channel_not_found")
	ErrCodeAlertmanagerChannelNameMismatch  = errors.MustNewCode("alertmanager_channel_name_mismatch")
	ErrCodeAlertmanagerChannelInvalid       = errors.MustNewCode("alertmanager_channel_invalid")
	ErrCodeAlertmanagerChannelAlreadyExists = errors.MustNewCode("alertmanager_channel_already_exists")
)

var (
	// Regular expression to match anything before "_configs".
	receiverTypeRegex = regexp.MustCompile(`^(.+)_configs`)
)

type Channels = []*Channel

// Channel represents a single receiver of the alertmanager config.
type Channel struct {
	bun.BaseModel `bun:"table:notification_channel"`

	types.Identifiable
	types.TimeAuditable
	// Name is the DNS1123 identity references will migrate onto. Until then
	// DisplayName is the receiver name inside Data and what policies and rules
	// reference, so it keeps the v1 wire tag and Name stays off the v1 contract.
	Name        string `json:"-" bun:"name"`
	DisplayName string `json:"name" required:"true" bun:"display_name" description:"The channel name. Alert rules and routing policies reference it."`
	// TODO: type this as ChannelKind once v1 is gone.
	Type  string `json:"type" required:"true" bun:"type" description:"The channel kind, such as slack."`
	Data  string `json:"data" required:"true" bun:"data" description:"The channel configuration as a JSON document."`
	OrgID string `json:"orgId" required:"true" bun:"org_id" description:"The organization the channel belongs to."`

	// Spec is the v2 spec a read returns, of the kind Type names. A v2 write
	// stores it as the caller wrote it and a v1 write derives it from the
	// defaulted receiver. Only a row the migration could not backfill has none.
	// StoredSpec is the column, written by fillSpec and decoded by AfterScanRow.
	Spec       ChannelSpec `json:"-" bun:"-"`
	StoredSpec string      `json:"-" bun:"spec,type:text,nullzero"`
}

var _ bun.AfterScanRowHook = (*Channel)(nil)

// AfterScanRow decodes the stored spec under Type, which bun cannot do column by
// column because the spec's Go type depends on it.
func (c *Channel) AfterScanRow(context.Context) error {
	if c.StoredSpec == "" {
		c.Spec = nil
		return nil
	}

	channelKind, ok := parseChannelKind(c.Type)
	if !ok {
		return errors.NewInternalf(errors.CodeInternal, "channel %q stores a spec under unmodelled type %q", c.DisplayName, c.Type)
	}

	spec, _ := buildEmptyChannelSpecForKind(channelKind)
	stored, err := dropRemovedSpecFields(c.StoredSpec, spec)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "unmarshal channel %q spec", c.DisplayName)
	}
	if err := json.Unmarshal(stored, spec); err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "unmarshal channel %q spec", c.DisplayName)
	}
	c.Spec = spec

	return nil
}

// dropRemovedSpecFields keeps only the top-level keys spec still declares, so a
// spec stored before a field was removed still decodes; requests stay strict.
func dropRemovedSpecFields(stored string, spec ChannelSpec) ([]byte, error) {
	var fields map[string]json.RawMessage
	if err := json.Unmarshal([]byte(stored), &fields); err != nil {
		return nil, err
	}

	specType := reflect.TypeOf(spec).Elem()
	declared := make(map[string]bool, specType.NumField())
	for i := 0; i < specType.NumField(); i++ {
		name, _, _ := strings.Cut(specType.Field(i).Tag.Get("json"), ",")
		if name != "" && name != "-" {
			declared[name] = true
		}
	}

	for name := range fields {
		if !declared[name] {
			delete(fields, name)
		}
	}

	return json.Marshal(fields)
}

func (c *Channel) fillSpec(spec ChannelSpec) error {
	stored, err := json.Marshal(spec)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "marshal channel %q spec", c.DisplayName)
	}
	c.Spec, c.StoredSpec = spec, string(stored)

	return nil
}

const channelNameSuffixLen = 8

// generateChannelName is a copy of dashboardtypes.generateDashboardName: slugify
// the display name, then append a random suffix rather than looping on collisions.
func generateChannelName(displayName string) string {
	const dns1123LabelMaxLen = 63
	suffixAlphabet := []byte("abcdefghijklmnopqrstuvwxyz0123456789")

	var b strings.Builder
	b.Grow(len(displayName))
	prevHyphen := false
	for _, r := range strings.ToLower(displayName) {
		switch {
		case (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'):
			b.WriteRune(r)
			prevHyphen = false
		case b.Len() > 0 && !prevHyphen:
			b.WriteByte('-')
			prevHyphen = true
		}
	}
	prefix := strings.TrimRight(b.String(), "-")

	suffix := make([]byte, channelNameSuffixLen)
	if _, err := rand.Read(suffix); err != nil {
		panic(errors.WrapInternalf(err, errors.CodeInternal, "read random for channel name suffix"))
	}
	for i := range suffix {
		suffix[i] = suffixAlphabet[int(suffix[i])%len(suffixAlphabet)]
	}

	maxPrefix := dns1123LabelMaxLen - 1 - channelNameSuffixLen
	if len(prefix) > maxPrefix {
		prefix = strings.TrimRight(prefix[:maxPrefix], "-")
	}
	if prefix == "" {
		return string(suffix)
	}
	return prefix + "-" + string(suffix)
}

func NewConfigFromChannels(globalConfig GlobalConfig, routeConfig RouteConfig, channels Channels, orgID string) (*Config, error) {
	cfg, err := NewDefaultConfig(
		globalConfig,
		routeConfig,
		orgID,
	)
	if err != nil {
		return nil, err
	}

	for _, channel := range channels {
		receiver, err := NewReceiver(channel.Data)
		if err != nil {
			return nil, err
		}

		err = cfg.CreateReceiver(receiver)
		if err != nil {
			return nil, err
		}
	}

	return cfg, nil
}

func MapChannelNamesToIDs(channels Channels, names []string) ([]string, error) {
	idByName := make(map[string]string, len(channels))
	for _, channel := range channels {
		idByName[channel.DisplayName] = channel.ID.StringValue()
	}

	ids := make([]string, 0, len(names))
	for _, name := range names {
		id, ok := idByName[name]
		if !ok {
			return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "notification channel %q does not exist", name)
		}
		ids = append(ids, id)
	}

	return ids, nil
}

// MapKnownChannelNamesToIDs skips names with no matching channel instead of failing.
func MapKnownChannelNamesToIDs(channels Channels, names []string) []string {
	idByName := make(map[string]string, len(channels))
	for _, channel := range channels {
		idByName[channel.DisplayName] = channel.ID.StringValue()
	}

	ids := make([]string, 0, len(names))
	for _, name := range names {
		if id, ok := idByName[name]; ok {
			ids = append(ids, id)
		}
	}

	return ids
}

func NewStatsFromChannels(channels Channels) map[string]any {
	stats := make(map[string]any)
	for _, channel := range channels {
		key := "alertmanager.channel.type." + channel.Type

		if _, ok := stats[key]; !ok {
			stats[key] = int64(1)
		} else {
			stats[key] = stats[key].(int64) + 1
		}
	}

	stats["alertmanager.channel.count"] = int64(len(channels))
	return stats
}
