package tokenizer

import (
	"context"
	"time"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Tokenizer interface {
	factory.Service
	// Create a new token. The auth client ID is nil for tokens issued by SigNoz's own login.
	CreateToken(context.Context, *authtypes.Identity, map[string]string, *valuer.UUID) (*authtypes.Token, error)

	// Get the token by access token.
	GetTokenByAccessToken(context.Context, string) (*authtypes.Token, error)

	// Get the token by refresh token or previous refresh token.
	GetTokenByRefreshToken(context.Context, string) (*authtypes.Token, error)

	// Get the identity of the user and of the token itself from the access token.
	GetIdentity(context.Context, string) (*authtypes.Identity, *authtypes.TokenIdentity, error)

	// Rotate the input token and return a new token. Fails for tokens issued to an auth client.
	RotateToken(context.Context, string, string) (*authtypes.Token, error)

	// Rotate the token by refresh token. The previous refresh token returns the current pair within the rotation duration and fails after it.
	RotateTokenByRefreshToken(context.Context, string) (*authtypes.Token, error)

	// Delete the token by access token.
	DeleteToken(context.Context, string) error

	// Delete the token by refresh token or previous refresh token.
	DeleteTokenByRefreshToken(context.Context, string) error

	// Delete all tokens by userID.
	DeleteTokensByUserID(context.Context, valuer.UUID) error

	// Delete all tokens issued to an auth client.
	DeleteTokensByAuthClientID(context.Context, valuer.UUID) error

	// Delete the identity by userID.
	DeleteIdentity(context.Context, valuer.UUID) error

	// Set the last observed at for an access token.
	SetLastObservedAt(context.Context, string, time.Time) error

	// Returns the config of the tokenizer.
	Config() Config

	// Gets the last observed at for each user in an org.
	ListMaxLastObservedAtByOrgID(context.Context, valuer.UUID) (map[valuer.UUID]time.Time, error)

	statsreporter.StatsCollector
}
