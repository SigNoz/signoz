package imploauth

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/modules/oauth"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
)

type handler struct {
	settings factory.ScopedProviderSettings
	module   oauth.Module
}

// NewHandler writes RFC 6749 responses, never the SigNoz response envelope.
func NewHandler(providerSettings factory.ProviderSettings, module oauth.Module) oauth.Handler {
	return &handler{
		settings: factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/oauth/imploauth"),
		module:   module,
	}
}

func (handler *handler) GetServerMetadata(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	handler.writeJSON(ctx, rw, http.StatusOK, handler.module.GetServerMetadata(ctx))
}

func (handler *handler) Authorize(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	consentURL, err := handler.module.Authorize(ctx, authtypes.NewOAuthAuthorizeRequestFromValues(req.URL.Query()))
	if err != nil {
		handler.writeError(ctx, rw, req, err)
		return
	}

	http.Redirect(rw, req, consentURL.String(), http.StatusFound)
}

func (handler *handler) Token(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	// RFC 6749 §5.1: token responses, errors included, must not be cached.
	rw.Header().Set("Cache-Control", "no-store")
	rw.Header().Set("Pragma", "no-cache")

	if err := req.ParseForm(); err != nil {
		handler.writeError(ctx, rw, req, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "malformed form body"))
		return
	}

	var (
		token *authtypes.Token
		err   error
	)

	switch grantType := req.PostForm.Get("grant_type"); grantType {
	case authtypes.AuthClientGrantTypeAuthorizationCode.StringValue():
		token, err = handler.module.ExchangeAuthorizationCode(ctx, req.PostForm.Get("code"), req.PostForm.Get("code_verifier"), req.PostForm.Get("client_id"), req.PostForm.Get("redirect_uri"))
	case authtypes.AuthClientGrantTypeRefreshToken.StringValue():
		token, err = handler.module.ExchangeRefreshToken(ctx, req.PostForm.Get("refresh_token"), req.PostForm.Get("client_id"))
	default:
		err = authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeUnsupportedGrantType, "grant_type must be authorization_code or refresh_token")
	}

	if err != nil {
		handler.writeError(ctx, rw, req, err)
		return
	}

	handler.writeJSON(ctx, rw, http.StatusOK, authtypes.NewOAuthTokenFromToken(token, handler.module.GetRotationInterval(ctx)))
}

func (handler *handler) Revoke(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	if err := req.ParseForm(); err != nil {
		handler.writeError(ctx, rw, req, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "malformed form body"))
		return
	}

	token := req.PostForm.Get("token")
	if token == "" {
		handler.writeError(ctx, rw, req, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "token is required"))
		return
	}

	// RFC 7009 §2.2: respond 200 whether or not the token existed.
	handler.module.Revoke(ctx, token, req.PostForm.Get("token_type_hint"))
	rw.WriteHeader(http.StatusOK)
}

func (handler *handler) writeError(ctx context.Context, rw http.ResponseWriter, req *http.Request, err error) {
	oauthErr := new(authtypes.OAuthError)
	if !errors.As(err, &oauthErr) {
		handler.settings.Logger().ErrorContext(ctx, "oauth request failed", errors.Attr(err))
		oauthErr = authtypes.NewOAuthError(http.StatusInternalServerError, authtypes.OAuthErrorCodeServerError, "internal server error")
	}

	if oauthErr.RedirectURI != "" {
		redirectURL, err := oauthErr.RedirectURL()
		if err == nil {
			http.Redirect(rw, req, redirectURL, http.StatusFound)
			return
		}

		oauthErr = authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "invalid redirect_uri")
	}

	handler.writeJSON(ctx, rw, oauthErr.StatusCode, oauthErr)
}

func (handler *handler) writeJSON(ctx context.Context, rw http.ResponseWriter, statusCode int, body any) {
	data, err := json.Marshal(body)
	if err != nil {
		handler.settings.Logger().ErrorContext(ctx, "failed to marshal oauth response", errors.Attr(err))
		rw.WriteHeader(http.StatusInternalServerError)
		return
	}

	rw.Header().Set("Content-Type", "application/json")
	rw.WriteHeader(statusCode)
	_, _ = rw.Write(data)
}
