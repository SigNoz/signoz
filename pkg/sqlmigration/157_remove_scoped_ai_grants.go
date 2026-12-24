package sqlmigration

import (
	"context"
	"crypto/sha256"
	"fmt"
	"strings"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
)

type removeScopedAIGrants struct{}

// The regular role scanner rejects key-scoped AI selectors before we can remove them.
type scopedAIGrantRole struct {
	bun.BaseModel `bun:"table:role"`

	ID                string               `bun:"id,pk"`
	OrgID             string               `bun:"org_id"`
	TransactionGroups []scopedAIGrantGroup `bun:"transaction_groups,type:text"`
}

type scopedAIGrantGroup struct {
	Relation    string `json:"relation"`
	ObjectGroup struct {
		Resource struct {
			Type string `json:"type"`
			Kind string `json:"kind"`
		} `json:"resource"`
		Selectors []string `json:"selectors"`
	} `json:"objectGroup"`
}

func NewRemoveScopedAIGrantsFactory() factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("remove_scoped_ai_grants"), func(context.Context, factory.ProviderSettings, Config) (SQLMigration, error) {
		return &removeScopedAIGrants{}, nil
	})
}

func (migration *removeScopedAIGrants) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *removeScopedAIGrants) Up(ctx context.Context, db *bun.DB) error {
	return db.RunInTx(ctx, nil, func(ctx context.Context, tx bun.Tx) error {
		var roles []*scopedAIGrantRole
		if err := tx.NewSelect().Model(&roles).
			Where("transaction_groups LIKE ? ESCAPE '!'", `%"builder!_ai!_query/%/%`).
			Scan(ctx); err != nil {
			return err
		}

		var objectIDs []string
		for _, role := range roles {
			removed := role.removeScopedAIGrants()
			if len(removed) == 0 {
				continue
			}

			objectIDs = append(objectIDs, removed...)
			if _, err := tx.NewUpdate().Model(role).Column("transaction_groups").WherePK().Exec(ctx); err != nil {
				return err
			}
		}

		if len(objectIDs) == 0 {
			return nil
		}

		_, err := tx.NewDelete().Table("tuple").
			Where("store IN (SELECT id FROM store WHERE name = ? AND deleted_at IS NULL)", "signoz").
			Where("object_type = ? AND relation = ?", "telemetryresource", "read").
			Where("object_id IN (?)", bun.In(objectIDs)).
			Exec(ctx)
		return err
	})
}

func (migration *removeScopedAIGrants) Down(context.Context, *bun.DB) error {
	return nil
}

func (role *scopedAIGrantRole) removeScopedAIGrants() []string {
	var objectIDs []string
	kept := role.TransactionGroups[:0]
	for _, group := range role.TransactionGroups {
		resource := group.ObjectGroup.Resource
		if resource.Type != "telemetryresource" || group.Relation != "read" || len(group.ObjectGroup.Selectors) == 0 {
			kept = append(kept, group)
			continue
		}

		selectors := group.ObjectGroup.Selectors[:0]
		for _, selector := range group.ObjectGroup.Selectors {
			parts := strings.SplitN(selector, "/", 3)
			if len(parts) != 3 || parts[0] != "builder_ai_query" {
				selectors = append(selectors, selector)
				continue
			}

			// OpenFGA stores the first 16 bytes of the selector hash in the object ID.
			hash := sha256.Sum256([]byte(selector))
			objectIDs = append(objectIDs, fmt.Sprintf("organization/%s/%s/%x", role.OrgID, resource.Kind, hash[:16]))
		}

		if len(selectors) > 0 {
			group.ObjectGroup.Selectors = selectors
			kept = append(kept, group)
		}
	}

	role.TransactionGroups = kept
	return objectIDs
}
