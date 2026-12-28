package alertmanagertypes

import (
	"encoding/json"
	"reflect"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// NewChannelFromReceiver builds a channel from a receiver alone, as a repair
// split does, so the name is generated from its display name and the type and
// spec derived from it.
func NewChannelFromReceiver(receiver *Receiver, orgID string) (*Channel, error) {
	channel, err := newChannelWithoutSpec(receiver, orgID)
	if err != nil {
		return nil, err
	}

	// A receiver v2 cannot represent is refused rather than stored, so every
	// row written from here on reads through v2.
	channelConfig, err := channel.deriveChannelConfig()
	if err != nil {
		return nil, err
	}
	spec, err := channelConfig.toChannelSpec()
	if err != nil {
		return nil, err
	}
	if err := channel.fillSpec(spec); err != nil {
		return nil, err
	}

	return channel, nil
}

func newChannelWithoutSpec(receiver *Receiver, orgID string) (*Channel, error) {
	if receiver.Name == DefaultReceiverName {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAlertmanagerChannelInvalid, "cannot use %s name as a channel name", receiver.Name)
	}

	channelType := receiverChannelType(receiver)
	if channelType == "" {
		return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAlertmanagerChannelInvalid, "channel '%s' must have at least one notification configuration (e.g., email_configs, webhook_configs, slack_configs)", receiver.Name)
	}

	data, err := json.Marshal(receiver)
	if err != nil {
		return nil, errors.WrapInvalidInputf(err, errors.CodeInvalidInput, "cannot save channel %q notification configuration", receiver.Name)
	}

	return &Channel{
		Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable: types.TimeAuditable{CreatedAt: time.Now(), UpdatedAt: time.Now()},
		Name:          valuer.NewDisplayName(receiver.Name).GenerateName(),
		DisplayName:   receiver.Name,
		Type:          channelType,
		Data:          string(data),
		OrgID:         orgID,
	}, nil
}

// receiverChannelType returns the type a channel is stored under: the kind for
// a notifier v2 models, else the notifier's own *_configs name. For the latter
// it walks Receiver's own fields first (native), then the embed (upstream);
// first non-empty *_configs slice wins.
func receiverChannelType(receiver *Receiver) string {
	for _, channelKind := range channelKinds {
		if channelKind.countConfigs(receiver) > 0 {
			return channelKind.kind.StringValue()
		}
	}
	if t := nonEmptyConfigsField(reflect.ValueOf(*receiver)); t != "" {
		return t
	}
	if t := nonEmptyConfigsField(reflect.ValueOf(*receiver.Receiver)); t != "" {
		return t
	}
	return ""
}

func nonEmptyConfigsField(v reflect.Value) string {
	t := v.Type()
	for i := 0; i < t.NumField(); i++ {
		field := t.Field(i)
		fieldVal := v.Field(i)

		if fieldVal.Kind() != reflect.Slice || fieldVal.Len() == 0 {
			continue
		}

		yamlTag := field.Tag.Get("yaml")
		if yamlTag == "" {
			continue
		}

		// Extract the base type name (e.g., "email_configs" -> "email").
		matches := receiverTypeRegex.FindStringSubmatch(yamlTag)
		if len(matches) != 2 {
			continue
		}
		return matches[1]
	}
	return ""
}
