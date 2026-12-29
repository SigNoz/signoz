package sqltokenizerstore

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) authtypes.TokenStore {
	return &store{sqlstore: sqlstore}
}

func (store *store) Create(ctx context.Context, token *authtypes.StorableToken) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(token).
		Exec(ctx)
	if err != nil {
		return err
	}

	return nil
}

func (store *store) GetIdentityByUserID(ctx context.Context, userID valuer.UUID) (*authtypes.Identity, error) {
	user := new(types.User)
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(user).
		Where("id = ?", userID).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, types.ErrCodeUserNotFound, "user with id: %s does not exist", userID)
	}

	return authtypes.NewPrincipalUserIdentity(userID, user.OrgID, user.Email, authtypes.IdentNProviderTokenizer), nil
}

func (store *store) GetByAccessToken(ctx context.Context, accessToken string) (*authtypes.StorableToken, error) {
	token := new(authtypes.StorableToken)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(token).
		Where("access_token = ?", accessToken).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeTokenNotFound, "token does not exist")
	}

	return token, nil
}

func (store *store) GetByAccessTokenOrPrevAccessToken(ctx context.Context, accessToken string) (*authtypes.StorableToken, error) {
	token := new(authtypes.StorableToken)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(token).
		Where("access_token = ?", accessToken).
		WhereOr("prev_access_token = ?", accessToken).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeTokenNotFound, "token does not exist")
	}

	return token, nil
}

func (store *store) GetByRefreshTokenOrPrevRefreshToken(ctx context.Context, refreshToken string) (*authtypes.StorableToken, error) {
	token := new(authtypes.StorableToken)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(token).
		Where("refresh_token = ?", refreshToken).
		WhereOr("prev_refresh_token = ?", refreshToken).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeTokenNotFound, "token does not exist")
	}

	return token, nil
}

func (store *store) GetByUserIDAndRefreshToken(ctx context.Context, userID valuer.UUID, refreshToken string) (*authtypes.StorableToken, error) {
	token := new(authtypes.StorableToken)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(token).
		Where("user_id = ?", userID).
		Where("refresh_token = ?", refreshToken).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeTokenNotFound, "token with user id: %s does not exist", userID)
	}

	return token, nil
}

func (store *store) ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*authtypes.StorableToken, error) {
	tokens := make([]*authtypes.StorableToken, 0)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&tokens).
		Join("JOIN users").
		JoinOn("users.id = auth_token.user_id").
		Where("org_id = ?", orgID).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return tokens, nil
}

func (store *store) ListByOrgIDs(ctx context.Context, orgIDs []valuer.UUID) ([]*authtypes.StorableToken, error) {
	tokens := make([]*authtypes.StorableToken, 0)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&tokens).
		Join("JOIN users").
		JoinOn("users.id = auth_token.user_id").
		Join("JOIN organizations").
		JoinOn("organizations.id = users.org_id").
		Where("organizations.id IN (?)", bun.In(orgIDs)).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return tokens, nil
}

func (store *store) DeleteByAccessToken(ctx context.Context, accessToken string) error {
	token := new(authtypes.StorableToken)

	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model(token).
		Where("access_token = ?", accessToken).
		Exec(ctx)
	if err != nil {
		return err
	}

	return nil
}

func (store *store) DeleteMany(ctx context.Context, tokenIDs []valuer.UUID) error {
	if len(tokenIDs) == 0 {
		return nil
	}

	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model(new(authtypes.StorableToken)).
		Where("id IN (?)", bun.In(tokenIDs)).
		Exec(ctx)
	if err != nil {
		return err
	}

	return nil
}

func (store *store) DeleteByUserID(ctx context.Context, userID valuer.UUID) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model(new(authtypes.StorableToken)).
		Where("user_id = ?", userID).
		Exec(ctx)
	if err != nil {
		return err
	}

	return nil
}

func (store *store) ListByRefreshTokenOrPrevRefreshToken(ctx context.Context, refreshToken string) ([]*authtypes.StorableToken, error) {
	var tokens []*authtypes.StorableToken

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&tokens).
		Where("refresh_token = ?", refreshToken).
		WhereOr("prev_refresh_token = ?", refreshToken).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return tokens, nil
}

func (store *store) ListByUserID(ctx context.Context, userID valuer.UUID) ([]*authtypes.StorableToken, error) {
	var tokens []*authtypes.StorableToken

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&tokens).
		Where("user_id = ?", userID).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return tokens, nil
}

func (store *store) ListByAuthClientID(ctx context.Context, authClientID valuer.UUID) ([]*authtypes.StorableToken, error) {
	var tokens []*authtypes.StorableToken

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&tokens).
		Where("auth_client_id = ?", authClientID).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return tokens, nil
}

func (store *store) UpdateByIDAndRefreshToken(ctx context.Context, token *authtypes.StorableToken, refreshToken string) error {
	res, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(token).
		Where("id = ?", token.ID).
		Where("refresh_token = ?", refreshToken).
		Exec(ctx)
	if err != nil {
		return err
	}

	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return errors.New(errors.TypeNotFound, authtypes.ErrCodeTokenNotFound, "token does not exist or has been rotated")
	}

	return nil
}

func (store *store) UpdateLastObservedAt(ctx context.Context, tokens []*authtypes.StorableToken) error {
	if len(tokens) == 0 {
		return nil
	}

	values := store.
		sqlstore.
		BunDBCtx(ctx).
		NewValues(&tokens).
		Column("id", "last_observed_at", "updated_at")

	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		With("update_cte", values).
		Model((*authtypes.StorableToken)(nil)).
		TableExpr("update_cte").
		Set("last_observed_at = update_cte.last_observed_at").
		Set("updated_at = update_cte.updated_at").
		Where("auth_token.id = update_cte.id").
		Exec(ctx)
	if err != nil {
		return err
	}

	return nil
}
