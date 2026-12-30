package binding

import (
	"io"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/jsonschema"
)

var (
	ErrCodeInvalidRequestQuery = errors.MustNewCode("invalid_request_query")
)

var (
	JSON BindingBody = &jsonBinding{}
	// JSONV2 rejects duplicate object keys and matches field names case-sensitively.
	JSONV2 BindingBody  = &jsonV2Binding{}
	Query  BindingQuery = &queryBinding{}
)

type BindingBody interface {
	BindBody(body io.Reader, obj any, opts ...jsonschema.UnmarshalOption) error
}

type BindingQuery interface {
	BindQuery(query map[string][]string, obj any) error
}
