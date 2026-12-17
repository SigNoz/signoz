package sqlmigration

import (
	"context"
	"strings"
	"time"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const managedNotificationTemplateBodyLayout = `{{ if $alert.is_missing_data -}}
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

type storableManagedNotificationTemplate struct {
	bun.BaseModel `bun:"table:notification_template"`

	ID          valuer.UUID `bun:"id,pk,type:text"`
	OrgID       string      `bun:"org_id,type:text,notnull"`
	Name        string      `bun:"name,type:text,notnull"`
	Description string      `bun:"description,type:text"`
	Body        string      `bun:"body,type:text,notnull"`
	AlertType   string      `bun:"alert_type,type:text,notnull"`
	Type        string      `bun:"type,type:text,notnull"`
	IsDefault   bool        `bun:"is_default,notnull"`
	CreatedAt   time.Time   `bun:"created_at"`
	UpdatedAt   time.Time   `bun:"updated_at"`
}

type addManagedNotificationTemplates struct{}

func NewAddManagedNotificationTemplatesFactory() factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("seed_notification_templates"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &addManagedNotificationTemplates{}, nil
	})
}

func (migration *addManagedNotificationTemplates) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addManagedNotificationTemplates) Up(ctx context.Context, db *bun.DB) error {
	valueSentences := managedNotificationTemplateSentences{firing: "The value is **$value**", recovering: "The value is **$value**", resolved: "The value is back to **$value**", notYet: "it hasn't"}
	definitions := []storableManagedNotificationTemplate{
		{
			AlertType:   "METRIC_BASED_ALERT",
			Name:        "Metrics default",
			Description: "Default body for metric alerts",
			Body:        newManagedNotificationTemplateBody(valueSentences, "[Open alert]($rule.url)"),
			IsDefault:   true,
		},
		{
			AlertType:   "LOGS_BASED_ALERT",
			Name:        "Logs default",
			Description: "Default body for log alerts",
			Body:        newManagedNotificationTemplateBody(managedNotificationTemplateSentences{firing: "**$value** log lines matched", recovering: "Matching log lines are at **$value**", resolved: "Matching log lines are back to **$value**", notYet: "they haven't"}, "[View logs]($log.url) · [Open alert]($rule.url)"),
			IsDefault:   true,
		},
		{
			AlertType:   "TRACES_BASED_ALERT",
			Name:        "Traces default",
			Description: "Default body for trace alerts",
			Body:        newManagedNotificationTemplateBody(valueSentences, "[View traces]($trace.url) · [Open alert]($rule.url)"),
			IsDefault:   true,
		},
		{
			AlertType:   "EXCEPTIONS_BASED_ALERT",
			Name:        "Exceptions default",
			Description: "Default body for exception alerts",
			Body:        newManagedNotificationTemplateBody(managedNotificationTemplateSentences{firing: "**$value** exceptions occurred", recovering: "Exceptions are at **$value**", resolved: "Exceptions are back to **$value**", notYet: "they haven't"}, "[View exceptions]($exception.url) · [Open alert]($rule.url)"),
			IsDefault:   true,
		},
		{
			AlertType:   "AI_TRACES_BASED_ALERT",
			Name:        "AI traces default",
			Description: "Default body for AI trace alerts",
			Body:        newManagedNotificationTemplateBody(valueSentences, "[View traces]($trace.url) · [Open alert]($rule.url)"),
			IsDefault:   true,
		},
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var orgIDs []string
	if err := tx.NewSelect().Table("organizations").Column("id").Scan(ctx, &orgIDs); err != nil {
		return err
	}

	existing := make([]*storableManagedNotificationTemplate, 0)
	if err := tx.NewSelect().Model(&existing).Column("org_id", "name", "alert_type", "type", "is_default").Scan(ctx); err != nil {
		return err
	}

	hasManaged := make(map[[3]string]bool)
	hasDefault := make(map[[2]string]bool)
	for _, template := range existing {
		if template.Type == "managed" {
			hasManaged[[3]string{template.OrgID, template.AlertType, template.Name}] = true
		}
		if template.IsDefault {
			hasDefault[[2]string{template.OrgID, template.AlertType}] = true
		}
	}

	now := time.Now()
	rows := make([]*storableManagedNotificationTemplate, 0, len(orgIDs)*len(definitions))
	for _, orgID := range orgIDs {
		for _, definition := range definitions {
			if hasManaged[[3]string{orgID, definition.AlertType, definition.Name}] {
				continue
			}
			isDefault := definition.IsDefault && !hasDefault[[2]string{orgID, definition.AlertType}]
			if isDefault {
				hasDefault[[2]string{orgID, definition.AlertType}] = true
			}
			rows = append(rows, &storableManagedNotificationTemplate{
				ID:          valuer.GenerateUUID(),
				OrgID:       orgID,
				Name:        definition.Name,
				Description: definition.Description,
				Body:        definition.Body,
				AlertType:   definition.AlertType,
				Type:        "managed",
				IsDefault:   isDefault,
				CreatedAt:   now,
				UpdatedAt:   now,
			})
		}
	}

	if len(rows) == 0 {
		return tx.Commit()
	}

	if _, err := tx.NewInsert().Model(&rows).Exec(ctx); err != nil {
		return err
	}

	return tx.Commit()
}

func (migration *addManagedNotificationTemplates) Down(context.Context, *bun.DB) error {
	return nil
}

type managedNotificationTemplateSentences struct {
	firing     string
	recovering string
	resolved   string
	notYet     string
}

func newManagedNotificationTemplateBody(sentences managedNotificationTemplateSentences, links string) string {
	return strings.NewReplacer(
		"<firing>", sentences.firing,
		"<recovering>", sentences.recovering,
		"<resolved>", sentences.resolved,
		"<notYet>", sentences.notYet,
		"<links>", links,
	).Replace(managedNotificationTemplateBodyLayout)
}
