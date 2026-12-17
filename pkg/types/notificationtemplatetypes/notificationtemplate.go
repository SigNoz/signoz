package notificationtemplatetypes

import (
	"slices"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
)

const managedBodyLayout = `{{ if $alert.is_missing_data -}}
**$rule.name** ($rule.severity) is not receiving data. The query has returned nothing since {{ $alert.starts_at | date "Jan 2 15:04 MST" }}.
{{- else if $alert.is_resolved -}}
**$rule.name** ($rule.severity) has resolved. <resolved>, no longer breaching the **$threshold** threshold. It ran for **{{ $alert.starts_at | since | humanizeDuration }}**.
{{- else if $alert.is_recovering -}}
**$rule.name** ($rule.severity) is recovering. <recovering>, no longer breaching the **$threshold** threshold, but <notYet> reached the **$rule.threshold.recovery_value** recovery threshold yet.
{{- else -}}
**$rule.name** ($rule.severity) is firing. <firing>, breaching the **$threshold** threshold, for **{{ $alert.starts_at | since | humanizeDuration }}** (since {{ $alert.starts_at | date "Jan 2 15:04 MST" }}).
{{- end }}
{{ range userLabels $labels }}
- **{{ .Name }}:** {{ .Value }}
{{- end }}

<links>`

var (
	ErrCodeNotificationTemplateNotFound     = errors.MustNewCode("notification_template_not_found")
	ErrCodeNotificationTemplateInvalidInput = errors.MustNewCode("notification_template_invalid_input")
	ErrCodeNotificationTemplateReadOnly     = errors.MustNewCode("notification_template_read_only")
)

var (
	TemplateTypeManaged = TemplateType{valuer.NewString("managed")}
	TemplateTypeCustom  = TemplateType{valuer.NewString("custom")}
)

var managedDefinitions = []managedDefinition{
	{
		alertType:   ruletypes.AlertTypeMetric,
		name:        "Metrics default",
		description: "Default body for metric alerts",
		body:        newManagedBody(valueSentences, "[Open alert]($rule.url)"),
		isDefault:   true,
	},
	{
		alertType:   ruletypes.AlertTypeLogs,
		name:        "Logs default",
		description: "Default body for log alerts",
		body:        newManagedBody(managedSentences{firing: "**$value** log lines matched", recovering: "Matching log lines are at **$value**", resolved: "Matching log lines are back to **$value**", notYet: "they haven't"}, "[View logs]($log.url) · [Open alert]($rule.url)"),
		isDefault:   true,
	},
	{
		alertType:   ruletypes.AlertTypeTraces,
		name:        "Traces default",
		description: "Default body for trace alerts",
		body:        newManagedBody(valueSentences, "[View traces]($trace.url) · [Open alert]($rule.url)"),
		isDefault:   true,
	},
	{
		alertType:   ruletypes.AlertTypeExceptions,
		name:        "Exceptions default",
		description: "Default body for exception alerts",
		body:        newManagedBody(managedSentences{firing: "**$value** exceptions occurred", recovering: "Exceptions are at **$value**", resolved: "Exceptions are back to **$value**", notYet: "they haven't"}, "[View exceptions]($exception.url) · [Open alert]($rule.url)"),
		isDefault:   true,
	},
	{
		alertType:   ruletypes.AlertTypeAITraces,
		name:        "AI traces default",
		description: "Default body for AI trace alerts",
		body:        newManagedBody(valueSentences, "[View traces]($trace.url) · [Open alert]($rule.url)"),
		isDefault:   true,
	},
}

var valueSentences = managedSentences{firing: "The value is **$value**", recovering: "The value is **$value**", resolved: "The value is back to **$value**", notYet: "it hasn't"}

type TemplateType struct {
	valuer.String
}

type NotificationTemplate struct {
	bun.BaseModel `bun:"table:notification_template,alias:notification_template" json:"-"`

	types.Identifiable
	types.TimeAuditable
	types.UserAuditable

	OrgID       valuer.UUID         `bun:"org_id,type:text,notnull" json:"-"`
	Name        string              `bun:"name,type:text,notnull" json:"name" required:"true"`
	Description string              `bun:"description,type:text" json:"description"`
	Body        string              `bun:"body,type:text,notnull" json:"body" required:"true" description:"Markdown with template variables, the same format as a rule's notificationBody."`
	AlertType   ruletypes.AlertType `bun:"alert_type,type:text,notnull" json:"alertType" required:"true"`
	Type        TemplateType        `bun:"type,type:text,notnull" json:"type" required:"true" description:"managed templates ship with SigNoz and are read-only except for isDefault; custom templates are created by users."`
	IsDefault   bool                `bun:"is_default,notnull" json:"isDefault" required:"true" description:"Whether the template pre-fills new rules of its alert type. Exactly one template per alert type is the default."`
}

type GettableNotificationTemplates = []*NotificationTemplate

type PostableNotificationTemplate struct {
	Name        string              `json:"name" required:"true"`
	Description string              `json:"description"`
	Body        string              `json:"body" required:"true"`
	AlertType   ruletypes.AlertType `json:"alertType" required:"true"`
	IsDefault   bool                `json:"isDefault"`
}

// UpdatableNotificationTemplate leaves out alertType, which can't change
// after creation.
type UpdatableNotificationTemplate struct {
	Name        string `json:"name" required:"true"`
	Description string `json:"description"`
	Body        string `json:"body" required:"true"`
	IsDefault   bool   `json:"isDefault"`
}

type ListNotificationTemplatesQuery struct {
	AlertType ruletypes.AlertType `query:"alertType" json:"alertType"`
}

func (TemplateType) Enum() []any {
	return []any{TemplateTypeManaged, TemplateTypeCustom}
}

func NewNotificationTemplate(orgID valuer.UUID, postable *PostableNotificationTemplate, createdBy string, now time.Time) (*NotificationTemplate, error) {
	template := &NotificationTemplate{
		Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
		TimeAuditable: types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
		UserAuditable: types.UserAuditable{CreatedBy: createdBy, UpdatedBy: createdBy},
		OrgID:         orgID,
		Name:          strings.TrimSpace(postable.Name),
		Description:   postable.Description,
		Body:          postable.Body,
		AlertType:     postable.AlertType,
		Type:          TemplateTypeCustom,
		IsDefault:     postable.IsDefault,
	}

	if err := template.Validate(); err != nil {
		return nil, err
	}

	return template, nil
}

// NewManagedNotificationTemplates returns every template SigNoz ships for the
// org. Each alert type has one with isDefault set: the default for orgs that
// haven't picked their own.
func NewManagedNotificationTemplates(orgID valuer.UUID, now time.Time) []*NotificationTemplate {
	templates := make([]*NotificationTemplate, 0, len(managedDefinitions))
	for _, definition := range managedDefinitions {
		templates = append(templates, &NotificationTemplate{
			Identifiable:  types.Identifiable{ID: valuer.GenerateUUID()},
			TimeAuditable: types.TimeAuditable{CreatedAt: now, UpdatedAt: now},
			OrgID:         orgID,
			Name:          definition.name,
			Description:   definition.description,
			Body:          definition.body,
			AlertType:     definition.alertType,
			Type:          TemplateTypeManaged,
			IsDefault:     definition.isDefault,
		})
	}

	return templates
}

// ManagedDefaultName names the managed template that is the shipped default
// for alertType.
func ManagedDefaultName(alertType ruletypes.AlertType) string {
	for _, definition := range managedDefinitions {
		if definition.alertType == alertType && definition.isDefault {
			return definition.name
		}
	}

	return ""
}

func SupportedAlertTypes() []ruletypes.AlertType {
	return []ruletypes.AlertType{
		ruletypes.AlertTypeMetric,
		ruletypes.AlertTypeLogs,
		ruletypes.AlertTypeTraces,
		ruletypes.AlertTypeExceptions,
		ruletypes.AlertTypeAITraces,
	}
}

func (template *NotificationTemplate) Validate() error {
	if template.Name == "" {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeNotificationTemplateInvalidInput, "name is required")
	}

	if strings.TrimSpace(template.Body) == "" {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeNotificationTemplateInvalidInput, "body is required")
	}

	if !slices.Contains(SupportedAlertTypes(), template.AlertType) {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeNotificationTemplateInvalidInput, "alertType %q is not supported", template.AlertType)
	}

	return nil
}

// Update applies updatable to the template. A managed template takes only
// isDefault and ignores the other fields. No template can stop being the
// default directly: another template of its alert type must be made the
// default instead.
func (template *NotificationTemplate) Update(updatable *UpdatableNotificationTemplate, updatedBy string, now time.Time) error {
	if template.IsDefault && !updatable.IsDefault {
		return errors.Newf(errors.TypeInvalidInput, ErrCodeNotificationTemplateInvalidInput, "notification template %s is the default for %s; make another template the default instead", template.ID, template.AlertType)
	}

	if template.Type != TemplateTypeManaged {
		template.Name = strings.TrimSpace(updatable.Name)
		template.Description = updatable.Description
		template.Body = updatable.Body
	}
	template.IsDefault = updatable.IsDefault
	template.UpdatedAt = now
	template.UpdatedBy = updatedBy

	return template.Validate()
}

func (template *NotificationTemplate) ErrIfManaged() error {
	if template.Type == TemplateTypeManaged {
		return errors.Newf(errors.TypeForbidden, ErrCodeNotificationTemplateReadOnly, "managed notification template %s can't be deleted", template.ID)
	}

	return nil
}

type managedDefinition struct {
	alertType   ruletypes.AlertType
	name        string
	description string
	body        string
	isDefault   bool
}

// managedSentences holds the alert-type specific opening of each state's
// sentence; notYet is the subject and verb of the recovering clause.
type managedSentences struct {
	firing     string
	recovering string
	resolved   string
	notYet     string
}

func newManagedBody(sentences managedSentences, links string) string {
	return strings.NewReplacer(
		"<firing>", sentences.firing,
		"<recovering>", sentences.recovering,
		"<resolved>", sentences.resolved,
		"<notYet>", sentences.notYet,
		"<links>", links,
	).Replace(managedBodyLayout)
}
