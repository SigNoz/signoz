package alertmanagertypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/prometheus/alertmanager/config"
)

type ChannelSlackConfig struct {
	SendResolved *bool                        `json:"sendResolved,omitempty" description:"Also notify when the alert resolves. Defaults to false."`
	APIURL       string                       `json:"apiUrl" required:"true" format:"password" description:"The Slack incoming webhook URL. A secret; returned by create, update and fetch by ID, never by list."`
	Channel      string                       `json:"channel" description:"The channel or user to post to, such as #alerts; empty uses the webhook default."`
	Title        valuer.UnsetOrNonEmptyString `json:"title,omitzero" description:"Alertmanager template for the message title; defaults to the Alertmanager Slack default."`
	Text         valuer.UnsetOrNonEmptyString `json:"text,omitzero" description:"Alertmanager template for the message body; defaults to the Alertmanager Slack default."`
	Color        valuer.UnsetOrNonEmptyString `json:"color,omitzero" description:"Alertmanager template for the attachment color; defaults to the Alertmanager Slack default."`
	TitleLink    valuer.UnsetOrNonEmptyString `json:"titleLink,omitzero" description:"Alertmanager template for the link the title opens; defaults to the Alertmanager Slack default."`
	Pretext      valuer.UnsetOrNonEmptyString `json:"pretext,omitzero" description:"Alertmanager template for the text shown above the attachment; defaults to the Alertmanager Slack default."`
	Fallback     valuer.UnsetOrNonEmptyString `json:"fallback,omitzero" description:"Alertmanager template for the plain-text summary shown where attachments cannot render; defaults to the Alertmanager Slack default."`
	Footer       valuer.UnsetOrNonEmptyString `json:"footer,omitzero" description:"Alertmanager template for the attachment footer; defaults to the Alertmanager Slack default."`
	Fields       []ChannelSlackField          `json:"fields,omitzero" description:"Attachment fields appended to the message; each requires title and value."`
	Actions      []ChannelSlackAction         `json:"actions,omitzero" description:"Attachment buttons; each requires type and text plus url or name."`
}

type ChannelSlackField struct {
	Title string `json:"title" required:"true" description:"The field title."`
	Value string `json:"value" required:"true" description:"The field value; an Alertmanager template."`
	Short *bool  `json:"short,omitempty" description:"Render the field side by side with other short fields."`
}

// ChannelSlackAction is a link button when URL is set, otherwise a message
// button that needs Name. Upstream clears whichever side is not in use.
type ChannelSlackAction struct {
	Type    string                    `json:"type" required:"true" description:"The Slack action type, normally button."`
	Text    string                    `json:"text" required:"true" description:"The button label."`
	URL     string                    `json:"url" description:"The link the button opens; required unless name is set."`
	Style   string                    `json:"style" description:"The button style: default, primary or danger."`
	Name    string                    `json:"name" description:"The action name Slack posts back for a message button; required unless url is set."`
	Value   string                    `json:"value" description:"The value Slack posts back with a message button."`
	Confirm *ChannelSlackConfirmation `json:"confirm,omitempty" description:"A confirmation dialog shown before the action runs."`
}

type ChannelSlackConfirmation struct {
	Text        string `json:"text" required:"true" description:"The dialog body."`
	Title       string `json:"title" description:"The dialog title."`
	OkText      string `json:"okText" description:"The label of the confirm button."`
	DismissText string `json:"dismissText" description:"The label of the cancel button."`
}

func (c *ChannelSlackConfig) UnmarshalJSON(data []byte) error {
	type alias ChannelSlackConfig
	if err := decodeStrict(data, (*alias)(c)); err != nil {
		return err
	}

	fillSendResolved(&c.SendResolved, config.DefaultSlackConfig.VSendResolved)
	c.Title.SetIfUnset(config.DefaultSlackConfig.Title)
	c.Text.SetIfUnset(config.DefaultSlackConfig.Text)
	c.Color.SetIfUnset(config.DefaultSlackConfig.Color)
	c.TitleLink.SetIfUnset(config.DefaultSlackConfig.TitleLink)
	c.Pretext.SetIfUnset(config.DefaultSlackConfig.Pretext)
	c.Fallback.SetIfUnset(config.DefaultSlackConfig.Fallback)
	c.Footer.SetIfUnset(config.DefaultSlackConfig.Footer)

	return c.Validate()
}

func (c ChannelSlackConfig) Validate() error {
	if c.APIURL == "" {
		return errors.NewInvalidInputf(ErrCodeAlertmanagerChannelInvalid, "config.spec.apiUrl is required for a slack channel")
	}

	for i, field := range c.Fields {
		if field.Title == "" || field.Value == "" {
			return errors.NewInvalidInputf(ErrCodeAlertmanagerChannelInvalid, "config.spec.fields[%d] requires title and value", i)
		}
	}

	for i, action := range c.Actions {
		if action.Type == "" || action.Text == "" {
			return errors.NewInvalidInputf(ErrCodeAlertmanagerChannelInvalid, "config.spec.actions[%d] requires type and text", i)
		}
		if action.URL == "" && action.Name == "" {
			return errors.NewInvalidInputf(ErrCodeAlertmanagerChannelInvalid, "config.spec.actions[%d] requires url or name", i)
		}
		if action.Confirm != nil && action.Confirm.Text == "" {
			return errors.NewInvalidInputf(ErrCodeAlertmanagerChannelInvalid, "config.spec.actions[%d].confirm requires text", i)
		}
	}

	return nil
}

func (c ChannelSlackConfig) ErrIfEgressInvalid(ctx context.Context, check func(context.Context, string) error) error {
	return check(ctx, c.APIURL)
}

func (c ChannelSlackConfig) toUndefaultedReceiver(displayName string) (*Receiver, error) {
	apiURL, err := parseSecretURL(c.APIURL)
	if err != nil {
		return nil, err
	}

	return &Receiver{Receiver: &config.Receiver{
		Name: displayName,
		SlackConfigs: []*config.SlackConfig{{
			NotifierConfig: config.NotifierConfig{VSendResolved: resolveSendResolved(c.SendResolved, config.DefaultSlackConfig.VSendResolved)},
			APIURL:         apiURL,
			Channel:        c.Channel,
			Title:          c.Title.StringValue(),
			Text:           c.Text.StringValue(),
			Color:          c.Color.StringValue(),
			TitleLink:      c.TitleLink.StringValue(),
			Pretext:        c.Pretext.StringValue(),
			Fallback:       c.Fallback.StringValue(),
			Footer:         c.Footer.StringValue(),
			Fields:         newUpstreamSlackFields(c.Fields),
			Actions:        newUpstreamSlackActions(c.Actions),
		}},
	}}, nil
}

func newChannelSlackConfigFromReceiver(name string, receiver *Receiver) (ChannelSpec, error) {
	slack := receiver.SlackConfigs[0]
	sendResolved := slack.VSendResolved

	if err := rejectAnyHTTPAuth(name, slack.HTTPConfig); err != nil {
		return nil, err
	}

	return &ChannelSlackConfig{
		SendResolved: &sendResolved,
		APIURL:       formatSecretURL(slack.APIURL),
		Channel:      slack.Channel,
		Title:        valuer.UnsetIfEmpty(slack.Title),
		Text:         valuer.UnsetIfEmpty(slack.Text),
		Color:        valuer.UnsetIfEmpty(slack.Color),
		TitleLink:    valuer.UnsetIfEmpty(slack.TitleLink),
		Pretext:      valuer.UnsetIfEmpty(slack.Pretext),
		Fallback:     valuer.UnsetIfEmpty(slack.Fallback),
		Footer:       valuer.UnsetIfEmpty(slack.Footer),
		Fields:       newChannelSlackFields(slack.Fields),
		Actions:      newChannelSlackActions(slack.Actions),
	}, nil
}

func newUpstreamSlackFields(fields []ChannelSlackField) []*config.SlackField {
	if len(fields) == 0 {
		return nil
	}

	upstream := make([]*config.SlackField, 0, len(fields))
	for _, field := range fields {
		upstream = append(upstream, &config.SlackField{Title: field.Title, Value: field.Value, Short: field.Short})
	}

	return upstream
}

func newChannelSlackFields(upstream []*config.SlackField) []ChannelSlackField {
	if len(upstream) == 0 {
		return nil
	}

	fields := make([]ChannelSlackField, 0, len(upstream))
	for _, field := range upstream {
		fields = append(fields, ChannelSlackField{Title: field.Title, Value: field.Value, Short: field.Short})
	}

	return fields
}

func newUpstreamSlackActions(actions []ChannelSlackAction) []*config.SlackAction {
	if len(actions) == 0 {
		return nil
	}

	upstream := make([]*config.SlackAction, 0, len(actions))
	for _, action := range actions {
		upstreamAction := &config.SlackAction{Type: action.Type, Text: action.Text, URL: action.URL, Style: action.Style, Name: action.Name, Value: action.Value}
		if action.Confirm != nil {
			upstreamAction.ConfirmField = &config.SlackConfirmationField{Text: action.Confirm.Text, Title: action.Confirm.Title, OkText: action.Confirm.OkText, DismissText: action.Confirm.DismissText}
		}
		upstream = append(upstream, upstreamAction)
	}

	return upstream
}

func newChannelSlackActions(upstream []*config.SlackAction) []ChannelSlackAction {
	if len(upstream) == 0 {
		return nil
	}

	actions := make([]ChannelSlackAction, 0, len(upstream))
	for _, upstreamAction := range upstream {
		action := ChannelSlackAction{Type: upstreamAction.Type, Text: upstreamAction.Text, URL: upstreamAction.URL, Style: upstreamAction.Style, Name: upstreamAction.Name, Value: upstreamAction.Value}
		if upstreamAction.ConfirmField != nil {
			action.Confirm = &ChannelSlackConfirmation{Text: upstreamAction.ConfirmField.Text, Title: upstreamAction.ConfirmField.Title, OkText: upstreamAction.ConfirmField.OkText, DismissText: upstreamAction.ConfirmField.DismissText}
		}
		actions = append(actions, action)
	}

	return actions
}
