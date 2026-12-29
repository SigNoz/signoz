package sqlmigration

import (
	"context"
	"encoding/json"
	"log/slog"
	"strings"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/sqlstore"
)

type fillRuleNotificationBody struct {
	sqlstore sqlstore.SQLStore
	logger   *slog.Logger
}

func NewFillRuleNotificationBodyFactory(sqlstore sqlstore.SQLStore) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("fill_rule_notification_body"), func(ctx context.Context, ps factory.ProviderSettings, c Config) (SQLMigration, error) {
		return &fillRuleNotificationBody{sqlstore: sqlstore, logger: ps.Logger}, nil
	})
}

func (migration *fillRuleNotificationBody) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

// Up gives every rule without a notification body the body of its org's
// default template for the rule's alert type. Only notificationSettings is
// rewritten; every other key is written back byte for byte. A row that does
// not decode, or whose alert type has no default, is logged and left as is.
func (migration *fillRuleNotificationBody) Up(ctx context.Context, _ *bun.DB) error {
	return migration.sqlstore.RunInTxCtx(ctx, nil, func(ctx context.Context) error {
		db := migration.sqlstore.BunDBCtx(ctx)

		type defaultTemplateRow struct {
			bun.BaseModel `bun:"table:notification_template"`

			OrgID     string `bun:"org_id"`
			AlertType string `bun:"alert_type"`
			Body      string `bun:"body"`
		}

		defaultTemplates := make([]*defaultTemplateRow, 0)
		if err := db.NewSelect().Model(&defaultTemplates).Where("is_default = ?", true).Scan(ctx); err != nil {
			return err
		}

		defaultBodies := make(map[[2]string]string, len(defaultTemplates))
		for _, template := range defaultTemplates {
			defaultBodies[[2]string{template.OrgID, template.AlertType}] = template.Body
		}

		type ruleRow struct {
			bun.BaseModel `bun:"table:rule"`

			ID    string `bun:"id,pk"`
			OrgID string `bun:"org_id"`
			Data  string `bun:"data"`
		}

		rules := make([]*ruleRow, 0)
		if err := db.NewSelect().Model(&rules).Scan(ctx); err != nil {
			return err
		}

		var updated, undecodable, withoutDefault int
		for _, rule := range rules {
			data, changed, err := fillNotificationBody(rule.Data, func(alertType string) (string, bool) {
				body, ok := defaultBodies[[2]string{rule.OrgID, alertType}]
				return body, ok
			})
			if err != nil {
				undecodable++
				migration.logger.WarnContext(ctx, "failed to decode stored rule", slog.String("org_id", rule.OrgID), slog.String("rule_id", rule.ID), errors.Attr(err))
				continue
			}
			if !changed {
				if !hasNotificationBody(data) {
					withoutDefault++
					migration.logger.WarnContext(ctx, "no default notification template for the rule's alert type", slog.String("org_id", rule.OrgID), slog.String("rule_id", rule.ID))
				}
				continue
			}

			rule.Data = data
			if _, err := db.NewUpdate().Model(rule).Column("data").WherePK().Exec(ctx); err != nil {
				return err
			}
			updated++
		}

		migration.logger.InfoContext(ctx, "filled rule notification bodies", slog.Int("total", len(rules)), slog.Int("updated", updated), slog.Int("undecodable", undecodable), slog.Int("without_default", withoutDefault))
		return nil
	})
}

func (migration *fillRuleNotificationBody) Down(context.Context, *bun.DB) error {
	return nil
}

// fillNotificationBody returns the rule data with the default body for the
// rule's alert type set when its body is blank.
func fillNotificationBody(data string, defaultBody func(alertType string) (string, bool)) (string, bool, error) {
	rule := make(map[string]json.RawMessage)
	if err := json.Unmarshal([]byte(data), &rule); err != nil {
		return "", false, err
	}

	settings := make(map[string]json.RawMessage)
	if raw, ok := rule["notificationSettings"]; ok && string(raw) != "null" {
		if err := json.Unmarshal(raw, &settings); err != nil {
			return "", false, err
		}
	}

	var body string
	if raw, ok := settings["notificationBody"]; ok {
		if err := json.Unmarshal(raw, &body); err != nil {
			return "", false, err
		}
	}

	if strings.TrimSpace(body) != "" {
		return data, false, nil
	}

	var alertType string
	if raw, ok := rule["alertType"]; ok {
		if err := json.Unmarshal(raw, &alertType); err != nil {
			return "", false, err
		}
	}

	defaultValue, ok := defaultBody(alertType)
	if !ok {
		return data, false, nil
	}

	encodedBody, err := marshalUnescaped(defaultValue)
	if err != nil {
		return "", false, err
	}
	settings["notificationBody"] = encodedBody

	encodedSettings, err := marshalUnescaped(settings)
	if err != nil {
		return "", false, err
	}
	rule["notificationSettings"] = encodedSettings

	encoded, err := marshalUnescaped(rule)
	if err != nil {
		return "", false, err
	}

	return string(encoded), true, nil
}

func hasNotificationBody(data string) bool {
	var rule struct {
		NotificationSettings struct {
			NotificationBody string `json:"notificationBody"`
		} `json:"notificationSettings"`
	}
	if err := json.Unmarshal([]byte(data), &rule); err != nil {
		return false
	}

	return strings.TrimSpace(rule.NotificationSettings.NotificationBody) != ""
}
