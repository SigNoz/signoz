package imploauth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/modules/oauth"
	"github.com/SigNoz/signoz/pkg/modules/oauth/oauthtest"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func TestHandler_GetMetadata(t *testing.T) {
	module := oauthtest.NewMockModule(t)
	metadata := &oauth.AuthorizationServerMetadata{
		Issuer:                                 "https://signoz.example.com",
		AuthorizationEndpoint:                  "https://signoz.example.com/oauth/authorize",
		TokenEndpoint:                          "https://signoz.example.com/oauth/token",
		RevocationEndpoint:                     "https://signoz.example.com/oauth/revoke",
		ResponseTypesSupported:                 []string{"code"},
		GrantTypesSupported:                    []string{"authorization_code", "refresh_token"},
		CodeChallengeMethodsSupported:          []string{"S256"},
		TokenEndpointAuthMethodsSupported:      []string{"none"},
		RevocationEndpointAuthMethodsSupported: []string{"none"},
	}
	module.EXPECT().GetMetadata(mock.Anything).Return(metadata).Once()
	recorder := httptest.NewRecorder()

	NewHandler(module).GetMetadata(recorder, httptest.NewRequest(http.MethodGet, "/.well-known/oauth-authorization-server", nil))

	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Equal(t, "application/json", recorder.Header().Get("Content-Type"))
	var body map[string]any
	require.NoError(t, json.Unmarshal(recorder.Body.Bytes(), &body))
	assert.Len(t, body, 9)
	assert.Equal(t, metadata.Issuer, body["issuer"])
}

func TestHandler_Authorize(t *testing.T) {
	t.Run("Success", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		query := validAuthorizeValues()
		module.EXPECT().Authorize(mock.Anything, query).Return("https://signoz.example.com/oauth/consent?req=123", nil).Once()
		recorder := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/oauth/authorize?"+query.Encode(), nil)

		NewHandler(module).Authorize(recorder, req)

		assert.Equal(t, http.StatusFound, recorder.Code)
		assert.Equal(t, "https://signoz.example.com/oauth/consent?req=123", recorder.Header().Get("Location"))
	})

	t.Run("UnconfirmedClient", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		query := validAuthorizeValues()
		module.EXPECT().Authorize(mock.Anything, query).Return("", oauth.NewError(oauth.ErrorInvalidRequest, "The client is invalid.", http.StatusBadRequest)).Once()
		recorder := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/oauth/authorize?"+query.Encode(), nil)

		NewHandler(module).Authorize(recorder, req)

		assert.Equal(t, http.StatusBadRequest, recorder.Code)
		assert.Empty(t, recorder.Header().Get("Location"))
		assertOAuthErrorBody(t, recorder, oauth.ErrorInvalidRequest)
	})

	t.Run("ValidationErrorRedirect", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		query := validAuthorizeValues()
		redirectURI := "https://client.example/callback?existing=value"
		module.EXPECT().Authorize(mock.Anything, query).Return("", oauth.NewError(oauth.ErrorUnsupportedResponseType, "The response type must be code.", http.StatusBadRequest).WithRedirect(redirectURI, "opaque-state")).Once()
		recorder := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/oauth/authorize?"+query.Encode(), nil)

		NewHandler(module).Authorize(recorder, req)

		assert.Equal(t, http.StatusFound, recorder.Code)
		location, err := url.Parse(recorder.Header().Get("Location"))
		require.NoError(t, err)
		assert.Equal(t, "value", location.Query().Get("existing"))
		assert.Equal(t, oauth.ErrorUnsupportedResponseType, location.Query().Get("error"))
		assert.Equal(t, "The response type must be code.", location.Query().Get("error_description"))
		assert.Equal(t, "opaque-state", location.Query().Get("state"))
	})
}

func TestHandler_CreateToken(t *testing.T) {
	t.Run("Success", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		form := url.Values{"grant_type": {"authorization_code"}, "code": {"opaque-code"}}
		module.EXPECT().CreateToken(mock.Anything, form).Return(&oauth.TokenResponse{AccessToken: "access", RefreshToken: "refresh", TokenType: "Bearer", ExpiresIn: 1800}, nil).Once()
		recorder := httptest.NewRecorder()
		req := formRequest("/oauth/token", form)

		NewHandler(module).CreateToken(recorder, req)

		assert.Equal(t, http.StatusOK, recorder.Code)
		assertTokenHeaders(t, recorder)
		assert.JSONEq(t, `{"access_token":"access","refresh_token":"refresh","token_type":"Bearer","expires_in":1800}`, recorder.Body.String())
		assert.NotContains(t, recorder.Body.String(), `"status"`)
	})

	t.Run("Error", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		form := url.Values{"grant_type": {"authorization_code"}, "code": {"consumed-code"}}
		module.EXPECT().CreateToken(mock.Anything, form).Return(nil, oauth.NewError(oauth.ErrorInvalidGrant, "The grant is invalid.", http.StatusBadRequest)).Once()
		recorder := httptest.NewRecorder()
		req := formRequest("/oauth/token", form)

		NewHandler(module).CreateToken(recorder, req)

		assert.Equal(t, http.StatusBadRequest, recorder.Code)
		assertTokenHeaders(t, recorder)
		assertOAuthErrorBody(t, recorder, oauth.ErrorInvalidGrant)
		assert.NotContains(t, recorder.Body.String(), `"status"`)
	})

	t.Run("MalformedForm", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		recorder := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPost, "/oauth/token", strings.NewReader("code=%zz"))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

		NewHandler(module).CreateToken(recorder, req)

		assert.Equal(t, http.StatusBadRequest, recorder.Code)
		assertTokenHeaders(t, recorder)
		assertOAuthErrorBody(t, recorder, oauth.ErrorInvalidRequest)
	})
}

func TestHandler_Revoke(t *testing.T) {
	t.Run("Success", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		form := url.Values{"token": {"token-to-revoke"}, "token_type_hint": {"refresh_token"}, "client_id": {"mcp.signozauthclient.com"}}
		module.EXPECT().Revoke(mock.Anything, "token-to-revoke", "refresh_token").Return(nil).Once()
		recorder := httptest.NewRecorder()
		req := formRequest("/oauth/revoke", form)

		NewHandler(module).Revoke(recorder, req)

		assert.Equal(t, http.StatusOK, recorder.Code)
		assert.Empty(t, recorder.Body.String())
	})

	t.Run("MissingToken", func(t *testing.T) {
		module := oauthtest.NewMockModule(t)
		recorder := httptest.NewRecorder()
		req := formRequest("/oauth/revoke", url.Values{"token_type_hint": {"access_token"}})

		NewHandler(module).Revoke(recorder, req)

		assert.Equal(t, http.StatusBadRequest, recorder.Code)
		assertOAuthErrorBody(t, recorder, oauth.ErrorInvalidRequest)
	})
}

func formRequest(target string, form url.Values) *http.Request {
	req := httptest.NewRequest(http.MethodPost, target, strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	return req
}

func assertTokenHeaders(t *testing.T, recorder *httptest.ResponseRecorder) {
	t.Helper()
	assert.Equal(t, "application/json", recorder.Header().Get("Content-Type"))
	assert.Equal(t, "no-store", recorder.Header().Get("Cache-Control"))
	assert.Equal(t, "no-cache", recorder.Header().Get("Pragma"))
}

func assertOAuthErrorBody(t *testing.T, recorder *httptest.ResponseRecorder, code string) {
	t.Helper()
	var body map[string]any
	require.NoError(t, json.Unmarshal(recorder.Body.Bytes(), &body))
	assert.Equal(t, code, body["error"])
	assert.NotEmpty(t, body["error_description"])
	assert.NotContains(t, body, "status")
}
