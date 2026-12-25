package sqlmigration

import (
	"context"
	"time"

	"github.com/uptrace/bun"
	"github.com/uptrace/bun/migrate"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type storableMCPAuthClient struct {
	bun.BaseModel `bun:"table:auth_client"`

	ID              valuer.UUID `bun:"id,pk,type:text"`
	Type            string      `bun:"type"`
	Name            string      `bun:"name"`
	DisplayName     string      `bun:"display_name"`
	ClientID        string      `bun:"client_id"`
	RedirectURIs    []string    `bun:"redirect_uris,type:text"`
	GrantTypes      []string    `bun:"grant_types,type:text"`
	ConsentRequired bool        `bun:"consent_required"`
	Enabled         bool        `bun:"enabled"`
	OrgID           string      `bun:"org_id"`
	CreatedAt       time.Time   `bun:"created_at"`
	UpdatedAt       time.Time   `bun:"updated_at"`
}

type addMCPAuthClient struct {
	domain string
}

func NewAddMCPAuthClientFactory(domain string) factory.ProviderFactory[SQLMigration, Config] {
	return factory.NewProviderFactory(factory.MustNewName("add_mcp_auth_client"), func(_ context.Context, _ factory.ProviderSettings, _ Config) (SQLMigration, error) {
		return &addMCPAuthClient{domain: domain}, nil
	})
}

func (migration *addMCPAuthClient) Register(migrations *migrate.Migrations) error {
	return migrations.Register(migration.Up, migration.Down)
}

func (migration *addMCPAuthClient) Up(ctx context.Context, db *bun.DB) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	var orgIDs []string
	if err := tx.NewSelect().Table("organizations").Column("id").Scan(ctx, &orgIDs); err != nil {
		return err
	}

	if len(orgIDs) == 0 {
		return tx.Commit()
	}

	now := time.Now()
	clients := make([]*storableMCPAuthClient, 0, len(orgIDs))

	for _, orgID := range orgIDs {
		clients = append(clients, &storableMCPAuthClient{
			ID:              valuer.GenerateUUID(),
			Type:            "managed",
			Name:            "signoz-mcp",
			DisplayName:     "SigNoz MCP",
			ClientID:        "signoz-mcp." + migration.domain,
			RedirectURIs:    []string{"{{.MCPURL}}/oauth/callback"},
			GrantTypes:      []string{"authorization_code", "refresh_token"},
			ConsentRequired: true,
			Enabled:         true,
			OrgID:           orgID,
			CreatedAt:       now,
			UpdatedAt:       now,
		})
	}

	if _, err := tx.NewInsert().Model(&clients).On("CONFLICT (org_id, name) DO NOTHING").Exec(ctx); err != nil {
		return err
	}

	return tx.Commit()
}

func (migration *addMCPAuthClient) Down(context.Context, *bun.DB) error {
	return nil
}
