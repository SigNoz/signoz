package middleware

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/featuretypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	ErrCodeGateClosed = errors.MustNewCode("gate_closed")
)

type Gate struct {
	flagger flagger.Flagger
}

func NewGate(flagger flagger.Flagger) *Gate {
	return &Gate{flagger: flagger}
}

// On responds with not found unless the flag is enabled for the org in the claims.
// Gated routes must stay registered: unmatched paths fall through to the web handler, which answers 200 with index.html.
func (middleware *Gate) On(flag featuretypes.Name, next http.HandlerFunc, suggestions ...string) http.HandlerFunc {
	return func(rw http.ResponseWriter, req *http.Request) {
		ctx := req.Context()
		claims, err := authtypes.ClaimsFromContext(ctx)
		if err != nil {
			render.Error(rw, err)
			return
		}

		evalCtx := featuretypes.NewFlaggerEvaluationContext(valuer.MustNewUUID(claims.OrgID))
		if !middleware.flagger.BooleanOrEmpty(ctx, flag, evalCtx) {
			render.Error(rw, errors.NewNotFoundf(ErrCodeGateClosed, "this endpoint is not available").WithSuggestions(suggestions...))
			return
		}

		next(rw, req)
	}
}

// OnWithoutOrg is On for open routes that run before the org is known; the flag is evaluated without an org.
func (middleware *Gate) OnWithoutOrg(flag featuretypes.Name, next http.HandlerFunc, suggestions ...string) http.HandlerFunc {
	return func(rw http.ResponseWriter, req *http.Request) {
		if !middleware.flagger.BooleanOrEmpty(req.Context(), flag, featuretypes.NewFlaggerEvaluationContext(valuer.UUID{})) {
			render.Error(rw, errors.NewNotFoundf(ErrCodeGateClosed, "this endpoint is not available").WithSuggestions(suggestions...))
			return
		}

		next(rw, req)
	}
}
