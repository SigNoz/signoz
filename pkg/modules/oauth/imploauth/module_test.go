package imploauth

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	stderrors "errors"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/cache"
	"github.com/SigNoz/signoz/pkg/cache/memorycache"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory/factorytest"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/modules/authclient/authclienttest"
	"github.com/SigNoz/signoz/pkg/modules/oauth"
	"github.com/SigNoz/signoz/pkg/modules/user/usertest"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/tokenizer/tokenizertest"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

type oauthModuleTest struct {
	module     oauth.Module
	cache      cache.Cache
	authClient *authclienttest.MockModule
	tokenizer  *tokenizertest.MockTokenizer
	userGetter *usertest.MockGetter
}

func TestGetMetadata(t *testing.T) {
	testModule := newOAuthModuleTest(t, "https://signoz.example.com/signoz/")

	metadata := testModule.module.GetMetadata(context.Background())

	assert.Equal(t, "https://signoz.example.com/signoz", metadata.Issuer)
	assert.Equal(t, "https://signoz.example.com/signoz/oauth/authorize", metadata.AuthorizationEndpoint)
	assert.Equal(t, "https://signoz.example.com/signoz/oauth/token", metadata.TokenEndpoint)
	assert.Equal(t, "https://signoz.example.com/signoz/oauth/revoke", metadata.RevocationEndpoint)
	assert.Equal(t, []string{"code"}, metadata.ResponseTypesSupported)
	assert.Equal(t, []string{"authorization_code", "refresh_token"}, metadata.GrantTypesSupported)
	assert.Equal(t, []string{"S256"}, metadata.CodeChallengeMethodsSupported)
	assert.Equal(t, []string{"none"}, metadata.TokenEndpointAuthMethodsSupported)
	assert.Equal(t, []string{"none"}, metadata.RevocationEndpointAuthMethodsSupported)
}

func TestAuthorize(t *testing.T) {
	testCases := []struct {
		name             string
		mutate           func(url.Values)
		clients          func(*authtypes.AuthClient) []*authtypes.AuthClient
		expectedCode     string
		expectedRedirect bool
	}{
		{
			name:   "Valid",
			mutate: func(url.Values) {},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
		},
		{
			name: "UnsupportedResponseType",
			mutate: func(values url.Values) {
				values.Set("response_type", "token")
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorUnsupportedResponseType,
			expectedRedirect: true,
		},
		{
			name: "PlainCodeChallengeMethod",
			mutate: func(values url.Values) {
				values.Set("code_challenge_method", "plain")
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorInvalidRequest,
			expectedRedirect: true,
		},
		{
			name: "ShortCodeChallenge",
			mutate: func(values url.Values) {
				values.Set("code_challenge", strings.Repeat("a", 42))
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorInvalidRequest,
			expectedRedirect: true,
		},
		{
			name: "LongCodeChallenge",
			mutate: func(values url.Values) {
				values.Set("code_challenge", strings.Repeat("a", 44))
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorInvalidRequest,
			expectedRedirect: true,
		},
		{
			name: "InvalidCodeChallengeAlphabet",
			mutate: func(values url.Values) {
				values.Set("code_challenge", strings.Repeat("a", 42)+"=")
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorInvalidRequest,
			expectedRedirect: true,
		},
		{
			name:   "MissingAuthorizationCodeGrant",
			mutate: func(url.Values) {},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				client.GrantTypes = []string{authtypes.AuthClientGrantTypeRefreshToken}
				return []*authtypes.AuthClient{client}
			},
			expectedCode:     oauth.ErrorUnauthorizedClient,
			expectedRedirect: true,
		},
		{
			name:   "DisabledClient",
			mutate: func(url.Values) {},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				enabled := false
				client.Enabled = &enabled
				return []*authtypes.AuthClient{client}
			},
			expectedCode: oauth.ErrorInvalidRequest,
		},
		{
			name: "RedirectURIMismatch",
			mutate: func(values url.Values) {
				values.Set("redirect_uri", "https://attacker.example/callback")
			},
			clients: func(client *authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{client}
			},
			expectedCode: oauth.ErrorInvalidRequest,
		},
		{
			name:   "UnknownClient",
			mutate: func(url.Values) {},
			clients: func(*authtypes.AuthClient) []*authtypes.AuthClient {
				return []*authtypes.AuthClient{}
			},
			expectedCode: oauth.ErrorInvalidRequest,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			testModule := newOAuthModuleTest(t, "https://signoz.example.com/signoz")
			client := newOAuthClient(t, valuer.GenerateUUID())
			testModule.authClient.EXPECT().ListByClientID(mock.Anything, client.ClientID).Return(testCase.clients(client), nil).Once()
			values := validAuthorizeValues()
			testCase.mutate(values)

			consentURL, err := testModule.module.Authorize(context.Background(), values)
			if testCase.expectedCode != "" {
				oauthErr := requireOAuthError(t, err)
				assert.Equal(t, testCase.expectedCode, oauthErr.Code)
				assert.Equal(t, http.StatusBadRequest, oauthErr.StatusCode)
				if testCase.expectedRedirect {
					assert.Equal(t, values.Get("redirect_uri"), oauthErr.RedirectURI)
					assert.Equal(t, values.Get("state"), oauthErr.State)
				} else {
					assert.Empty(t, oauthErr.RedirectURI)
				}
				return
			}

			require.NoError(t, err)
			parsed, parseErr := url.Parse(consentURL)
			require.NoError(t, parseErr)
			assert.Equal(t, "https://signoz.example.com/signoz/oauth/consent", parsed.Scheme+"://"+parsed.Host+parsed.Path)
			requestID, uuidErr := valuer.NewUUID(parsed.Query().Get("req"))
			require.NoError(t, uuidErr)
			request := new(authtypes.AuthRequest)
			require.NoError(t, testModule.cache.Get(context.Background(), valuer.UUID{}, authtypes.AuthRequestCacheKey(requestID), request))
			assert.Equal(t, values.Get("client_id"), request.ClientID)
			assert.Equal(t, values.Get("redirect_uri"), request.RedirectURI)
			assert.Equal(t, []string{"openid", "profile"}, request.Scopes)
			assert.Equal(t, values.Get("state"), request.State)
			assert.Equal(t, values.Get("resource"), request.Resource)
			assert.Equal(t, values.Get("code_challenge"), request.CodeChallenge)
			assert.Equal(t, "S256", request.CodeChallengeMethod)
			assert.WithinDuration(t, request.CreatedAt.Add(authtypes.AuthRequestTTL), request.ExpiresAt, time.Second)
		})
	}
}

func TestCreateTokenFromAuthorizationCode(t *testing.T) {
	testModule := newOAuthModuleTest(t, "https://signoz.example.com")
	orgID := valuer.GenerateUUID()
	client := newOAuthClient(t, orgID)
	values, authCode := validAuthorizationCodeGrant(orgID, client)
	userID := authCode.UserID
	require.NoError(t, testModule.cache.Set(context.Background(), valuer.UUID{}, authtypes.AuthCodeCacheKey(values.Get("code")), authCode, authtypes.AuthCodeTTL))
	testModule.authClient.EXPECT().Get(mock.Anything, orgID, client.ID).Return(client, nil).Once()
	user := &types.User{
		Identifiable: types.Identifiable{ID: userID},
		OrgID:        orgID,
		Email:        valuer.MustNewEmail("user@example.com"),
	}
	testModule.userGetter.EXPECT().GetUserByOrgIDAndID(mock.Anything, orgID, userID).Return(user, nil).Once()
	testModule.tokenizer.EXPECT().CreateToken(mock.Anything, mock.MatchedBy(func(identity *authtypes.Identity) bool {
		return identity.UserID == userID && identity.OrgID == orgID && identity.Email == user.Email
	}), map[string]string{}).Return(&authtypes.Token{AccessToken: "access-token", RefreshToken: "refresh-token"}, nil).Once()
	testModule.tokenizer.EXPECT().Config().Return(tokenizer.Config{Rotation: tokenizer.RotationConfig{Interval: 30 * time.Minute}}).Once()

	response, err := testModule.module.CreateToken(context.Background(), values)
	require.NoError(t, err)
	assert.Equal(t, "access-token", response.AccessToken)
	assert.Equal(t, "refresh-token", response.RefreshToken)
	assert.Equal(t, "Bearer", response.TokenType)
	assert.Equal(t, 1800, response.ExpiresIn)

	_, err = testModule.module.CreateToken(context.Background(), values)
	oauthErr := requireOAuthError(t, err)
	assert.Equal(t, oauth.ErrorInvalidGrant, oauthErr.Code)
}

func TestCreateTokenFromAuthorizationCode_Errors(t *testing.T) {
	testCases := []struct {
		name           string
		mutate         func(url.Values, *authtypes.AuthCode, *authtypes.AuthClient)
		clientFound    bool
		expectedCode   string
		expectedStatus int
	}{
		{
			name: "ExpiredCode",
			mutate: func(_ url.Values, authCode *authtypes.AuthCode, _ *authtypes.AuthClient) {
				authCode.ExpiresAt = time.Now().Add(-time.Minute)
			},
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "ClientIDMismatch",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("client_id", "other.signozauthclient.com")
			},
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "RedirectURIMismatch",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("redirect_uri", "https://other.example/callback")
			},
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name:           "MissingClient",
			mutate:         func(url.Values, *authtypes.AuthCode, *authtypes.AuthClient) {},
			clientFound:    false,
			expectedCode:   oauth.ErrorInvalidClient,
			expectedStatus: http.StatusUnauthorized,
		},
		{
			name: "DisabledClient",
			mutate: func(_ url.Values, _ *authtypes.AuthCode, client *authtypes.AuthClient) {
				enabled := false
				client.Enabled = &enabled
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidClient,
			expectedStatus: http.StatusUnauthorized,
		},
		{
			name: "ShortVerifier",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("code_verifier", strings.Repeat("a", 42))
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "MissingVerifier",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Del("code_verifier")
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "LongVerifier",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("code_verifier", strings.Repeat("a", 129))
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "InvalidVerifierAlphabet",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("code_verifier", strings.Repeat("a", 42)+"!")
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "InvalidStoredChallengeMethod",
			mutate: func(_ url.Values, authCode *authtypes.AuthCode, _ *authtypes.AuthClient) {
				authCode.CodeChallengeMethod = "plain"
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name: "WrongVerifier",
			mutate: func(values url.Values, _ *authtypes.AuthCode, _ *authtypes.AuthClient) {
				values.Set("code_verifier", strings.Repeat("b", 43))
			},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
		{
			name:           "MissingUser",
			mutate:         func(url.Values, *authtypes.AuthCode, *authtypes.AuthClient) {},
			clientFound:    true,
			expectedCode:   oauth.ErrorInvalidGrant,
			expectedStatus: http.StatusBadRequest,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			testModule := newOAuthModuleTest(t, "https://signoz.example.com")
			orgID := valuer.GenerateUUID()
			client := newOAuthClient(t, orgID)
			values, authCode := validAuthorizationCodeGrant(orgID, client)
			testCase.mutate(values, authCode, client)
			require.NoError(t, testModule.cache.Set(context.Background(), valuer.UUID{}, authtypes.AuthCodeCacheKey(values.Get("code")), authCode, authtypes.AuthCodeTTL))

			if testCase.clientFound || testCase.expectedCode == oauth.ErrorInvalidClient {
				if testCase.clientFound {
					testModule.authClient.EXPECT().Get(mock.Anything, orgID, client.ID).Return(client, nil).Once()
				} else {
					testModule.authClient.EXPECT().Get(mock.Anything, orgID, client.ID).Return(nil, errors.New(errors.TypeNotFound, authtypes.ErrCodeAuthClientNotFound, "client not found")).Once()
				}
			}
			if testCase.name == "MissingUser" {
				testModule.userGetter.EXPECT().GetUserByOrgIDAndID(mock.Anything, orgID, authCode.UserID).Return(nil, errors.New(errors.TypeNotFound, types.ErrCodeUserNotFound, "user not found")).Once()
			}

			_, err := testModule.module.CreateToken(context.Background(), values)
			oauthErr := requireOAuthError(t, err)
			assert.Equal(t, testCase.expectedCode, oauthErr.Code)
			assert.Equal(t, testCase.expectedStatus, oauthErr.StatusCode)
		})
	}
}

func TestCreateTokenFromRefreshToken(t *testing.T) {
	testCases := []struct {
		name          string
		enabled       bool
		grantTypes    []string
		rotateError   error
		expectedCode  string
		expectedToken bool
	}{
		{
			name:          "Valid",
			enabled:       true,
			grantTypes:    []string{authtypes.AuthClientGrantTypeRefreshToken},
			expectedToken: true,
		},
		{
			name:         "DisabledClient",
			enabled:      false,
			grantTypes:   []string{authtypes.AuthClientGrantTypeRefreshToken},
			expectedCode: oauth.ErrorInvalidClient,
		},
		{
			name:         "MissingRefreshGrant",
			enabled:      true,
			grantTypes:   []string{authtypes.AuthClientGrantTypeAuthorizationCode},
			expectedCode: oauth.ErrorInvalidClient,
		},
		{
			name:         "UnauthenticatedRefreshToken",
			enabled:      true,
			grantTypes:   []string{authtypes.AuthClientGrantTypeRefreshToken},
			rotateError:  errors.New(errors.TypeUnauthenticated, errors.CodeUnauthenticated, "invalid refresh token"),
			expectedCode: oauth.ErrorInvalidGrant,
		},
		{
			name:         "MissingRefreshToken",
			enabled:      true,
			grantTypes:   []string{authtypes.AuthClientGrantTypeRefreshToken},
			rotateError:  errors.New(errors.TypeNotFound, authtypes.ErrCodeTokenNotFound, "refresh token not found"),
			expectedCode: oauth.ErrorInvalidGrant,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			testModule := newOAuthModuleTest(t, "https://signoz.example.com")
			client := newOAuthClient(t, valuer.GenerateUUID())
			client.Enabled = &testCase.enabled
			client.GrantTypes = testCase.grantTypes
			testModule.authClient.EXPECT().ListByClientID(mock.Anything, client.ClientID).Return([]*authtypes.AuthClient{client}, nil).Once()
			values := url.Values{"grant_type": {"refresh_token"}, "client_id": {client.ClientID}, "refresh_token": {"current-refresh-token"}}
			if testCase.enabled && testCase.expectedCode != oauth.ErrorInvalidClient {
				testModule.tokenizer.EXPECT().RotateTokenByRefreshToken(mock.Anything, "current-refresh-token").Return(&authtypes.Token{AccessToken: "rotated-access", RefreshToken: "rotated-refresh"}, testCase.rotateError).Once()
			}
			if testCase.expectedToken {
				testModule.tokenizer.EXPECT().Config().Return(tokenizer.Config{Rotation: tokenizer.RotationConfig{Interval: time.Hour}}).Once()
			}

			response, err := testModule.module.CreateToken(context.Background(), values)
			if testCase.expectedToken {
				require.NoError(t, err)
				assert.Equal(t, "rotated-access", response.AccessToken)
				assert.Equal(t, "rotated-refresh", response.RefreshToken)
				assert.Equal(t, 3600, response.ExpiresIn)
				return
			}

			oauthErr := requireOAuthError(t, err)
			assert.Equal(t, testCase.expectedCode, oauthErr.Code)
			if testCase.expectedCode == oauth.ErrorInvalidClient {
				assert.Equal(t, http.StatusUnauthorized, oauthErr.StatusCode)
			} else {
				assert.Equal(t, http.StatusBadRequest, oauthErr.StatusCode)
			}
		})
	}
}

func TestCreateTokenFromRefreshToken_UnknownClient(t *testing.T) {
	testModule := newOAuthModuleTest(t, "https://signoz.example.com")
	clientID := "unknown.signozauthclient.com"
	testModule.authClient.EXPECT().ListByClientID(mock.Anything, clientID).Return([]*authtypes.AuthClient{}, nil).Once()

	_, err := testModule.module.CreateToken(context.Background(), url.Values{
		"grant_type":    {authtypes.AuthClientGrantTypeRefreshToken},
		"client_id":     {clientID},
		"refresh_token": {"refresh-token"},
	})

	oauthErr := requireOAuthError(t, err)
	assert.Equal(t, oauth.ErrorInvalidClient, oauthErr.Code)
	assert.Equal(t, http.StatusUnauthorized, oauthErr.StatusCode)
}

func TestCreateToken_UnsupportedGrantType(t *testing.T) {
	for _, values := range []url.Values{{}, {"grant_type": {"client_credentials"}}} {
		testModule := newOAuthModuleTest(t, "https://signoz.example.com")
		_, err := testModule.module.CreateToken(context.Background(), values)
		oauthErr := requireOAuthError(t, err)
		assert.Equal(t, oauth.ErrorUnsupportedGrantType, oauthErr.Code)
		assert.Equal(t, http.StatusBadRequest, oauthErr.StatusCode)
	}
}

func TestRevoke(t *testing.T) {
	testCases := []struct {
		name          string
		tokenTypeHint string
		expectedOrder []string
	}{
		{name: "AccessToken", tokenTypeHint: "access_token", expectedOrder: []string{"access_token", "refresh_token"}},
		{name: "RefreshToken", tokenTypeHint: "refresh_token", expectedOrder: []string{"refresh_token", "access_token"}},
		{name: "UnknownHint", tokenTypeHint: "unknown", expectedOrder: []string{"access_token", "refresh_token"}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			testModule := newOAuthModuleTest(t, "https://signoz.example.com")
			order := make([]string, 0, 2)
			testModule.tokenizer.EXPECT().DeleteToken(mock.Anything, "combined-token").Run(func(context.Context, string) {
				order = append(order, "access_token")
			}).Return(errors.New(errors.TypeInternal, errors.CodeInternal, "access delete failed")).Once()
			testModule.tokenizer.EXPECT().DeleteTokenByRefreshToken(mock.Anything, "combined-token").Run(func(context.Context, string) {
				order = append(order, "refresh_token")
			}).Return(errors.New(errors.TypeInternal, errors.CodeInternal, "refresh delete failed")).Once()

			err := testModule.module.Revoke(context.Background(), "combined-token", testCase.tokenTypeHint)

			assert.NoError(t, err)
			assert.Equal(t, testCase.expectedOrder, order)
		})
	}
}

func newOAuthModuleTest(t *testing.T, externalURL string) *oauthModuleTest {
	t.Helper()
	memoryCache, err := memorycache.New(context.Background(), factorytest.NewSettings(), cache.Config{Provider: "memory", Memory: cache.Memory{NumCounters: 1000, MaxCost: 1 << 20}})
	require.NoError(t, err)
	parsedExternalURL, err := url.Parse(externalURL)
	require.NoError(t, err)
	authClient := authclienttest.NewMockModule(t)
	tokenizer := tokenizertest.NewMockTokenizer(t)
	userGetter := usertest.NewMockGetter(t)
	module := NewModule(factorytest.NewSettings(), authClient, memoryCache, tokenizer, userGetter, global.Config{ExternalURL: parsedExternalURL})
	return &oauthModuleTest{module: module, cache: memoryCache, authClient: authClient, tokenizer: tokenizer, userGetter: userGetter}
}

func newOAuthClient(t *testing.T, orgID valuer.UUID) *authtypes.AuthClient {
	t.Helper()
	client, err := authtypes.NewManagedAuthClient(orgID, "mcp", "SigNoz MCP", []string{"https://client.example/callback"}, []string{authtypes.AuthClientGrantTypeAuthorizationCode, authtypes.AuthClientGrantTypeRefreshToken}, "signozauthclient.com")
	require.NoError(t, err)
	enabled := true
	client.Enabled = &enabled
	return client
}

func validAuthorizeValues() url.Values {
	verifier := strings.Repeat("a", 43)
	digest := sha256.Sum256([]byte(verifier))
	return url.Values{
		"response_type":         {"code"},
		"client_id":             {"mcp.signozauthclient.com"},
		"redirect_uri":          {"https://client.example/callback"},
		"code_challenge":        {base64.RawURLEncoding.EncodeToString(digest[:])},
		"code_challenge_method": {"S256"},
		"state":                 {"client-state"},
		"scope":                 {"openid profile"},
		"resource":              {"https://resource.example"},
	}
}

func validAuthorizationCodeGrant(orgID valuer.UUID, client *authtypes.AuthClient) (url.Values, *authtypes.AuthCode) {
	verifier := strings.Repeat("a", 43)
	digest := sha256.Sum256([]byte(verifier))
	values := url.Values{
		"grant_type":    {"authorization_code"},
		"code":          {"single-use-code"},
		"code_verifier": {verifier},
		"client_id":     {client.ClientID},
		"redirect_uri":  {client.RedirectURIs[0]},
	}
	authCode := &authtypes.AuthCode{
		ID:                  valuer.GenerateUUID(),
		OrgID:               orgID,
		AuthClientID:        client.ID,
		UserID:              valuer.GenerateUUID(),
		ClientID:            client.ClientID,
		RedirectURI:         client.RedirectURIs[0],
		Scopes:              []string{"openid"},
		Resource:            "https://resource.example",
		CodeChallenge:       base64.RawURLEncoding.EncodeToString(digest[:]),
		CodeChallengeMethod: "S256",
		CreatedAt:           time.Now(),
		ExpiresAt:           time.Now().Add(authtypes.AuthCodeTTL),
	}
	return values, authCode
}

func requireOAuthError(t *testing.T, err error) *oauth.Error {
	t.Helper()
	require.Error(t, err)
	oauthErr := new(oauth.Error)
	require.True(t, stderrors.As(err, &oauthErr))
	return oauthErr
}
