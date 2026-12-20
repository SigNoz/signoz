package imploauth

import (
	"context"
	"encoding/json"
	stderrors "errors"
	"net/http"
	"net/url"
	"time"

	"github.com/SigNoz/signoz/pkg/modules/oauth"
)

type handler struct {
	module oauth.Module
}

func NewHandler(module oauth.Module) oauth.Handler {
	return &handler{module: module}
}

func (handler *handler) GetMetadata(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	writeJSON(rw, http.StatusOK, handler.module.GetMetadata(ctx))
}

func (handler *handler) Authorize(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	consentURL, err := handler.module.Authorize(ctx, req.URL.Query())
	if err != nil {
		handler.writeAuthorizeError(rw, req, err)
		return
	}

	http.Redirect(rw, req, consentURL, http.StatusFound)
}

func (handler *handler) CreateToken(rw http.ResponseWriter, req *http.Request) {
	setTokenHeaders(rw)

	ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
	defer cancel()

	if err := req.ParseForm(); err != nil {
		writeJSON(rw, http.StatusBadRequest, oauth.NewError(oauth.ErrorInvalidRequest, "The request body must be valid form data.", http.StatusBadRequest))
		return
	}

	token, err := handler.module.CreateToken(ctx, req.PostForm)
	if err != nil {
		writeOAuthError(rw, err)
		return
	}

	writeJSON(rw, http.StatusOK, token)
}

func (handler *handler) Revoke(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	if err := req.ParseForm(); err != nil {
		writeJSON(rw, http.StatusBadRequest, oauth.NewError(oauth.ErrorInvalidRequest, "The request body must be valid form data.", http.StatusBadRequest))
		return
	}

	token := req.PostForm.Get("token")
	if token == "" {
		writeJSON(rw, http.StatusBadRequest, oauth.NewError(oauth.ErrorInvalidRequest, "The token is required.", http.StatusBadRequest))
		return
	}

	if err := handler.module.Revoke(ctx, token, req.PostForm.Get("token_type_hint")); err != nil {
		writeOAuthError(rw, err)
		return
	}

	rw.WriteHeader(http.StatusOK)
}

func (handler *handler) writeAuthorizeError(rw http.ResponseWriter, req *http.Request, err error) {
	oauthErr := asOAuthError(err)
	if oauthErr.RedirectURI == "" {
		writeJSON(rw, oauthErr.StatusCode, oauthErr)
		return
	}

	redirectURL, parseErr := url.Parse(oauthErr.RedirectURI)
	if parseErr != nil {
		writeJSON(rw, http.StatusBadRequest, oauth.NewError(oauth.ErrorInvalidRequest, "The redirect URI is invalid.", http.StatusBadRequest))
		return
	}

	query := redirectURL.Query()
	query.Set("error", oauthErr.Code)
	query.Set("error_description", oauthErr.Description)
	if oauthErr.State != "" {
		query.Set("state", oauthErr.State)
	}
	redirectURL.RawQuery = query.Encode()
	http.Redirect(rw, req, redirectURL.String(), http.StatusFound)
}

func writeOAuthError(rw http.ResponseWriter, err error) {
	oauthErr := asOAuthError(err)
	writeJSON(rw, oauthErr.StatusCode, oauthErr)
}

func asOAuthError(err error) *oauth.Error {
	oauthErr := new(oauth.Error)
	if stderrors.As(err, &oauthErr) {
		return oauthErr
	}
	return oauth.NewServerError(err)
}

func setTokenHeaders(rw http.ResponseWriter) {
	rw.Header().Set("Cache-Control", "no-store")
	rw.Header().Set("Pragma", "no-cache")
}

func writeJSON(rw http.ResponseWriter, statusCode int, response any) {
	rw.Header().Set("Content-Type", "application/json")
	rw.WriteHeader(statusCode)
	_ = json.NewEncoder(rw).Encode(response)
}
