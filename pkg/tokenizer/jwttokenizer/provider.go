package jwttokenizer

import (
	"context"
	"log/slog"
	"slices"
	"sync"
	"time"

	"github.com/dgraph-io/ristretto/v2"
	"github.com/golang-jwt/jwt/v5"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	emptyOrgID valuer.UUID = valuer.UUID{}
)

const (
	expectedLastObservedAtCacheEntries int64 = 5000
)

type provider struct {
	config              tokenizer.Config
	settings            factory.ScopedProviderSettings
	cache               cache.Cache
	tokenStore          authtypes.TokenStore
	lastObservedAtCache *ristretto.Cache[string, map[valuer.UUID]time.Time]
	lastObservedAtMtx   sync.RWMutex
	stopC               chan struct{}
}

func NewFactory(cache cache.Cache, tokenStore authtypes.TokenStore) factory.ProviderFactory[tokenizer.Tokenizer, tokenizer.Config] {
	return factory.NewProviderFactory(factory.MustNewName("jwt"), func(ctx context.Context, providerSettings factory.ProviderSettings, config tokenizer.Config) (tokenizer.Tokenizer, error) {
		return New(ctx, providerSettings, config, cache, tokenStore)
	})
}

func New(ctx context.Context, providerSettings factory.ProviderSettings, config tokenizer.Config, cache cache.Cache, tokenStore authtypes.TokenStore) (tokenizer.Tokenizer, error) {
	settings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/tokenizer/jwttokenizer")

	lastObservedAtCache, err := ristretto.NewCache(&ristretto.Config[string, map[valuer.UUID]time.Time]{
		NumCounters: 10 * expectedLastObservedAtCacheEntries, // 10x of expected entries
		MaxCost:     1 << 19,                                 // ~ 512 KB
		BufferItems: 64,
		Metrics:     false,
	})
	if err != nil {
		return nil, err
	}

	return tokenizer.NewWrappedTokenizer(settings, &provider{
		config:              config,
		settings:            settings,
		cache:               cache,
		tokenStore:          tokenStore,
		lastObservedAtCache: lastObservedAtCache,
		lastObservedAtMtx:   sync.RWMutex{},
		stopC:               make(chan struct{}),
	}), nil
}

func (provider *provider) Start(ctx context.Context) error {
	<-provider.stopC
	return nil
}

func (provider *provider) CreateToken(ctx context.Context, identity *authtypes.Identity, meta map[string]string, authClientID *valuer.UUID) (*authtypes.Token, error) {
	accessTokenClaims := Claims{
		UserID:       identity.UserID.String(),
		Email:        identity.Email.String(),
		OrgID:        identity.OrgID.String(),
		AuthClientID: authClientID,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(provider.config.Rotation.Interval)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}

	accessToken, err := jwt.NewWithClaims(jwt.SigningMethodHS256, accessTokenClaims).SignedString([]byte(provider.config.JWT.Secret))
	if err != nil {
		return nil, err
	}

	refreshTokenClaims := Claims{
		UserID:       identity.UserID.String(),
		Email:        identity.Email.String(),
		OrgID:        identity.OrgID.String(),
		AuthClientID: authClientID,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(provider.config.Lifetime.Max)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}

	refreshToken, err := jwt.NewWithClaims(jwt.SigningMethodHS256, refreshTokenClaims).SignedString([]byte(provider.config.JWT.Secret))
	if err != nil {
		return nil, err
	}

	return authtypes.NewTokenFromAccessTokenAndRefreshToken(accessToken, refreshToken, meta, identity.UserID, authClientID)
}

func (provider *provider) GetTokenByAccessToken(_ context.Context, accessToken string) (*authtypes.Token, error) {
	claims, err := provider.getClaimsFromToken(accessToken)
	if err != nil {
		return nil, err
	}

	return authtypes.NewTokenFromAccessTokenAndRefreshToken(accessToken, "", map[string]string{}, valuer.MustNewUUID(claims.UserID), claims.AuthClientID)
}

func (provider *provider) GetTokenByRefreshToken(_ context.Context, refreshToken string) (*authtypes.Token, error) {
	claims, err := provider.getClaimsFromToken(refreshToken)
	if err != nil {
		return nil, err
	}

	return authtypes.NewTokenFromAccessTokenAndRefreshToken("", refreshToken, map[string]string{}, valuer.MustNewUUID(claims.UserID), claims.AuthClientID)
}

func (provider *provider) GetIdentity(ctx context.Context, accessToken string) (*authtypes.Identity, *authtypes.TokenIdentity, error) {
	claims, err := provider.getClaimsFromToken(accessToken)
	if err != nil {
		return nil, nil, err
	}

	identity := authtypes.NewPrincipalUserIdentity(valuer.MustNewUUID(claims.UserID), valuer.MustNewUUID(claims.OrgID), valuer.MustNewEmail(claims.Email), authtypes.IdentNProviderTokenizer)

	return identity, authtypes.NewTokenIdentity(claims.AuthClientID), nil
}

func (provider *provider) DeleteToken(ctx context.Context, accessToken string) error {
	provider.settings.Logger().WarnContext(ctx, "Deleting token by access token is not supported for this tokenizer, this is a no-op", slog.String("tokenizer_provider", provider.config.Provider))
	return nil
}

func (provider *provider) RotateToken(ctx context.Context, _ string, refreshToken string) (*authtypes.Token, error) {
	claims, err := provider.getClaimsFromToken(refreshToken)
	if err != nil {
		return nil, err
	}

	if claims.AuthClientID != nil {
		return nil, errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "token was issued to an auth client")
	}

	return provider.createTokenFromClaims(ctx, claims)
}

func (provider *provider) RotateTokenByRefreshToken(ctx context.Context, refreshToken string) (*authtypes.Token, error) {
	claims, err := provider.getClaimsFromToken(refreshToken)
	if err != nil {
		return nil, err
	}

	return provider.createTokenFromClaims(ctx, claims)
}

func (provider *provider) DeleteTokenByRefreshToken(ctx context.Context, _ string) error {
	provider.settings.Logger().WarnContext(ctx, "Deleting token by refresh token is not supported for this tokenizer, this is a no-op", slog.String("tokenizer_provider", provider.config.Provider))
	return nil
}

func (provider *provider) DeleteTokensByUserID(ctx context.Context, userID valuer.UUID) error {
	provider.settings.Logger().WarnContext(ctx, "Deleting token by user id is not supported for this tokenizer, this is a no-op", slog.String("tokenizer_provider", provider.config.Provider))
	return nil
}

func (provider *provider) DeleteTokensByAuthClientID(ctx context.Context, _ valuer.UUID) error {
	provider.settings.Logger().WarnContext(ctx, "Deleting token by auth client id is not supported for this tokenizer, this is a no-op", slog.String("tokenizer_provider", provider.config.Provider))
	return nil
}

func (provider *provider) DeleteIdentity(ctx context.Context, userID valuer.UUID) error {
	provider.cache.Delete(ctx, emptyOrgID, identityCacheKey(userID))
	return nil
}

func (provider *provider) SetLastObservedAt(ctx context.Context, accessToken string, lastObservedAt time.Time) error {
	claims, err := provider.getClaimsFromToken(accessToken)
	if err != nil {
		provider.settings.Logger().ErrorContext(ctx, "failed to set last observed at", errors.Attr(err))
		return nil
	}

	// Ristretto is returning the same map on concurrent calls.
	// Lock the last observed at cache to avoid race condition on writing to the same map obtained from the cache.
	provider.lastObservedAtMtx.Lock()
	defer provider.lastObservedAtMtx.Unlock()
	cachedLastObservedAts, ok := provider.lastObservedAtCache.Get(claims.OrgID)
	if !ok {
		cachedLastObservedAts = make(map[valuer.UUID]time.Time)
	}

	cachedLastObservedAts[valuer.MustNewUUID(claims.UserID)] = lastObservedAt

	if ok := provider.lastObservedAtCache.Set(claims.OrgID, cachedLastObservedAts, 1); !ok {
		provider.settings.Logger().ErrorContext(ctx, "error caching last observed at timestamp", slog.String("user_id", claims.UserID))
	}

	return nil
}

func (provider *provider) Config() tokenizer.Config {
	return provider.config
}

func (provider *provider) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	stats := make(map[string]any)

	userIDToLastObservedAts := provider.listLastObservedAtDesc(orgID)

	if len(userIDToLastObservedAts) > 0 {
		userIDToLastObservedAtMax := userIDToLastObservedAts[0]
		for _, lastObservedAt := range userIDToLastObservedAtMax {
			if !lastObservedAt.IsZero() {
				stats["auth_token.last_observed_at.max.time"] = lastObservedAt.UTC()
				stats["auth_token.last_observed_at.max.time_unix"] = lastObservedAt.Unix()
				break
			}
		}
	}

	return stats, nil
}

func (provider *provider) createTokenFromClaims(ctx context.Context, claims Claims) (*authtypes.Token, error) {
	identity, err := provider.getOrSetIdentity(ctx, emptyOrgID, valuer.MustNewUUID(claims.UserID))
	if err != nil {
		return nil, err
	}

	return provider.CreateToken(ctx, identity, map[string]string{}, claims.AuthClientID)
}

func (provider *provider) getClaimsFromToken(token string) (Claims, error) {
	claims := Claims{}

	_, err := jwt.ParseWithClaims(token, &claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.Newf(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "unrecognized signing algorithm: %s", token.Method.Alg())
		}

		return []byte(provider.config.JWT.Secret), nil
	})

	if err != nil {
		return Claims{}, errors.Wrapf(err, errors.TypeUnauthenticated, errors.CodeUnauthenticated, "failed to parse jwt token")
	}

	return claims, nil
}

func (provider *provider) Stop(ctx context.Context) error {
	close(provider.stopC)
	return nil
}

func (provider *provider) ListMaxLastObservedAtByOrgID(ctx context.Context, orgID valuer.UUID) (map[valuer.UUID]time.Time, error) {
	userIDToLastObservedAts := provider.listLastObservedAtDesc(orgID)

	maxLastObservedAtPerUserID := make(map[valuer.UUID]time.Time)

	for _, userIDToLastObservedAt := range userIDToLastObservedAts {
		for userID, lastObservedAt := range userIDToLastObservedAt {
			if lastObservedAt.IsZero() {
				continue
			}

			if _, ok := maxLastObservedAtPerUserID[userID]; !ok {
				maxLastObservedAtPerUserID[userID] = lastObservedAt.UTC()
				continue
			}

			if lastObservedAt.UTC().After(maxLastObservedAtPerUserID[userID]) {
				maxLastObservedAtPerUserID[userID] = lastObservedAt.UTC()
			}
		}
	}

	return maxLastObservedAtPerUserID, nil
}

func (provider *provider) getOrSetIdentity(ctx context.Context, orgID, userID valuer.UUID) (*authtypes.Identity, error) {
	identity := new(authtypes.Identity)

	err := provider.cache.Get(ctx, orgID, identityCacheKey(userID), identity)
	if err != nil && !errors.Ast(err, errors.TypeNotFound) {
		provider.settings.Logger().ErrorContext(ctx, "failed to get identity from cache", errors.Attr(err))
	}

	if err == nil {
		return identity, nil
	}

	identity, err = provider.tokenStore.GetIdentityByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}

	err = provider.cache.Set(ctx, orgID, identityCacheKey(identity.UserID), identity, 0)
	if err != nil {
		provider.settings.Logger().ErrorContext(ctx, "failed to cache identity", errors.Attr(err))
	}

	return identity, nil
}

func (provider *provider) listLastObservedAtDesc(orgID valuer.UUID) []map[valuer.UUID]time.Time {
	var userIDToLastObservedAt []map[valuer.UUID]time.Time

	cachedLastObservedAts, ok := provider.lastObservedAtCache.Get(orgID.String())
	if !ok {
		return nil
	}

	for userID, lastObservedAt := range cachedLastObservedAts {
		userIDToLastObservedAt = append(userIDToLastObservedAt, map[valuer.UUID]time.Time{
			userID: lastObservedAt,
		})
	}

	// sort by descending order of last_observed_at
	slices.SortFunc(userIDToLastObservedAt, func(a, b map[valuer.UUID]time.Time) int {
		var aT, bT time.Time

		for _, t := range a {
			aT = t
			break
		}

		for _, t := range b {
			bT = t
			break
		}

		return bT.Compare(aT)
	})

	return userIDToLastObservedAt
}

func identityCacheKey(userID valuer.UUID) string {
	return "identity::" + userID.String()
}
