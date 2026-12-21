package implsession

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"path"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/session"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
)

type handler struct {
	module       session.Module
	globalConfig global.Config
}

func NewHandler(module session.Module, globalConfig global.Config) session.Handler {
	return &handler{module: module, globalConfig: globalConfig}
}

func (handler *handler) GetSessionContext(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	email, err := valuer.NewEmail(req.URL.Query().Get("email"))
	if err != nil {
		render.Error(rw, err)
		return
	}

	siteURL, err := url.Parse(req.URL.Query().Get("ref"))
	if err != nil {
		render.Error(rw, err)
		return
	}

	sessionContext, err := handler.module.GetSessionContext(ctx, email, siteURL)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, sessionContext)
}

func (handler *handler) CreateSessionByEmailPassword(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	body := new(authtypes.PostableEmailPasswordSession)
	if err := binding.JSON.BindBody(req.Body, body); err != nil {
		render.Error(rw, err)
		return
	}

	token, err := handler.module.CreatePasswordAuthNSession(ctx, authtypes.AuthNProviderEmailPassword, body.Email, body.Password, body.OrgID)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, authtypes.NewGettableTokenFromToken(token, handler.module.GetRotationInterval(ctx)))
}

func (handler *handler) CreateSessionByGoogleCallback(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	values := req.URL.Query()

	redirectURL, err := handler.module.CreateCallbackAuthNSession(ctx, authtypes.AuthNProviderGoogle, values)
	if err != nil {
		http.Redirect(rw, req, handler.getRedirectURLFromErr(err), http.StatusSeeOther)
		return
	}

	http.Redirect(rw, req, redirectURL, http.StatusSeeOther)
}

func (handler *handler) CreateSessionBySAMLCallback(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	err := req.ParseForm()
	if err != nil {
		render.Error(rw, err)
		return
	}

	redirectURL, err := handler.module.CreateCallbackAuthNSession(ctx, authtypes.AuthNProviderSAML, req.Form)
	if err != nil {
		http.Redirect(rw, req, handler.getRedirectURLFromErr(err), http.StatusSeeOther)
		return
	}

	http.Redirect(rw, req, redirectURL, http.StatusSeeOther)
}

func (handler *handler) CreateSessionByOIDCCallback(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	values := req.URL.Query()
	redirectURL, err := handler.module.CreateCallbackAuthNSession(ctx, authtypes.AuthNProviderOIDC, values)
	if err != nil {
		http.Redirect(rw, req, handler.getRedirectURLFromErr(err), http.StatusSeeOther)
		return
	}

	http.Redirect(rw, req, redirectURL, http.StatusSeeOther)
}

func (handler *handler) RotateSession(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	body := new(authtypes.PostableRotateToken)
	if err := binding.JSON.BindBody(req.Body, body); err != nil {
		render.Error(rw, err)
		return
	}

	accessToken, err := authtypes.AccessTokenFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	token, err := handler.module.RotateSession(ctx, accessToken, body.RefreshToken)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, authtypes.NewGettableTokenFromToken(token, handler.module.GetRotationInterval(ctx)))
}

func (handler *handler) DeleteSession(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	accessToken, err := authtypes.AccessTokenFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	err = handler.module.DeleteSession(ctx, accessToken)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}

func (handler *handler) getRedirectURLFromErr(err error) string {
	values := errors.AsURLValues(err)
	values.Add("callbackauthnerr", "true")

	return (&url.URL{
		// When UI is being served on a prefix, we need to redirect to the login page on the prefix.
		Path:     path.Join(handler.globalConfig.ExternalPath(), "/login"),
		RawQuery: values.Encode(),
	}).String()
}

// OAuth handlers write RFC 6749 responses, never the SigNoz response envelope.
func (handler *handler) GetOAuthServerMetadata(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	handler.writeOAuthJSON(rw, http.StatusOK, handler.module.GetOAuthServerMetadata(ctx))
}

func (handler *handler) AuthorizeOAuth(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	consentURL, err := handler.module.CreateAuthRequest(ctx, authtypes.NewOAuthAuthorizeRequestFromValues(req.URL.Query()))
	if err != nil {
		handler.writeOAuthError(rw, req, err)
		return
	}

	http.Redirect(rw, req, consentURL.String(), http.StatusFound)
}

func (handler *handler) CreateOAuthToken(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	// RFC 6749 §5.1: token responses, errors included, must not be cached.
	rw.Header().Set("Cache-Control", "no-store")
	rw.Header().Set("Pragma", "no-cache")

	if err := req.ParseForm(); err != nil {
		handler.writeOAuthError(rw, req, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "malformed form body"))
		return
	}

	postable, err := authtypes.NewPostableOAuthTokenFromValues(req.PostForm)
	if err != nil {
		handler.writeOAuthError(rw, req, err)
		return
	}

	var token *authtypes.Token

	switch postable.GrantType {
	case authtypes.AuthClientGrantTypeAuthorizationCode.StringValue():
		token, err = handler.module.CreateSessionByAuthCode(ctx, postable.Code, postable.CodeVerifier, postable.ClientID, postable.RedirectURI)
	case authtypes.AuthClientGrantTypeRefreshToken.StringValue():
		token, err = handler.module.RotateSessionByRefreshToken(ctx, postable.RefreshToken, postable.ClientID)
	}

	if err != nil {
		handler.writeOAuthError(rw, req, err)
		return
	}

	handler.writeOAuthJSON(rw, http.StatusOK, authtypes.NewOAuthTokenFromToken(token, handler.module.GetRotationInterval(ctx)))
}

func (handler *handler) RevokeOAuthToken(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	if err := req.ParseForm(); err != nil {
		handler.writeOAuthError(rw, req, authtypes.NewOAuthError(http.StatusBadRequest, authtypes.OAuthErrorCodeInvalidRequest, "malformed form body"))
		return
	}

	postable, err := authtypes.NewPostableOAuthRevocationFromValues(req.PostForm)
	if err != nil {
		handler.writeOAuthError(rw, req, err)
		return
	}

	// RFC 7009 §2.2: respond 200 whether or not the token existed.
	if err := handler.module.RevokeSession(ctx, postable.Token, postable.TokenTypeHint); err != nil {
		handler.writeOAuthError(rw, req, err)
		return
	}

	rw.WriteHeader(http.StatusOK)
}

func (handler *handler) GetAuthRequest(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	if claims.Principal != authtypes.PrincipalUser {
		render.Error(rw, errors.New(errors.TypeForbidden, errors.CodeForbidden, "only users can consent to auth clients"))
		return
	}

	id, err := valuer.NewUUID(mux.Vars(req)["id"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	authRequest, err := handler.module.GetAuthRequest(ctx, valuer.MustNewUUID(claims.OrgID), valuer.MustNewUUID(claims.UserID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, authRequest)
}

func (handler *handler) CreateAuthCode(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	if claims.Principal != authtypes.PrincipalUser {
		render.Error(rw, errors.New(errors.TypeForbidden, errors.CodeForbidden, "only users can consent to auth clients"))
		return
	}

	id, err := valuer.NewUUID(mux.Vars(req)["id"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	redirectURL, err := handler.module.CreateAuthCode(ctx, valuer.MustNewUUID(claims.OrgID), valuer.MustNewUUID(claims.UserID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusCreated, authtypes.NewGettableAuthRequestRedirect(redirectURL))
}

func (handler *handler) DeleteAuthRequest(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	if claims.Principal != authtypes.PrincipalUser {
		render.Error(rw, errors.New(errors.TypeForbidden, errors.CodeForbidden, "only users can consent to auth clients"))
		return
	}

	id, err := valuer.NewUUID(mux.Vars(req)["id"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	redirectURL, err := handler.module.DeleteAuthRequest(ctx, valuer.MustNewUUID(claims.OrgID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, authtypes.NewGettableAuthRequestRedirect(redirectURL))
}

func (handler *handler) writeOAuthError(rw http.ResponseWriter, req *http.Request, err error) {
	oauthErr := new(authtypes.OAuthError)
	if !errors.As(err, &oauthErr) {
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

	handler.writeOAuthJSON(rw, oauthErr.StatusCode, oauthErr)
}

func (handler *handler) writeOAuthJSON(rw http.ResponseWriter, statusCode int, body any) {
	data, err := json.Marshal(body)
	if err != nil {
		rw.WriteHeader(http.StatusInternalServerError)
		return
	}

	rw.Header().Set("Content-Type", "application/json")
	rw.WriteHeader(statusCode)
	_, _ = rw.Write(data)
}
