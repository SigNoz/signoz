package binding

import (
	"io"

	"github.com/SigNoz/signoz/pkg/errors"
)

var (
	ErrCodeInvalidRequestBody  = errors.MustNewCode("invalid_request_body")
	ErrCodeInvalidRequestField = errors.MustNewCode("invalid_request_field")
	ErrCodeInvalidRequestQuery = errors.MustNewCode("invalid_request_query")
)

var (
	JSON BindingBody = &jsonBinding{}
	// JSONV2 rejects duplicate object keys and matches field names case-sensitively.
	JSONV2 BindingBody  = &jsonV2Binding{}
	Query  BindingQuery = &queryBinding{}
)

type bindBodyOptions struct {
	DisallowUnknownFields bool
	UseNumber             bool
	UnknownFieldContext   string
}

type BindBodyOption func(*bindBodyOptions)

func newBindBodyOptions(opts ...BindBodyOption) *bindBodyOptions {
	bindBodyOptions := &bindBodyOptions{
		DisallowUnknownFields: false,
		UseNumber:             false,
	}

	for _, opt := range opts {
		opt(bindBodyOptions)
	}

	return bindBodyOptions
}

func WithDisallowUnknownFields(disallowUnknownFields bool) BindBodyOption {
	return func(options *bindBodyOptions) {
		options.DisallowUnknownFields = disallowUnknownFields
	}
}

func WithUnknownFieldContext(context string) BindBodyOption {
	return func(options *bindBodyOptions) {
		options.UnknownFieldContext = context
	}
}

func WithUseNumber(useNumber bool) BindBodyOption {
	return func(options *bindBodyOptions) {
		options.UseNumber = useNumber
	}
}

type BindingBody interface {
	BindBody(body io.Reader, obj any, opts ...BindBodyOption) error
}

type BindingQuery interface {
	BindQuery(query map[string][]string, obj any) error
}
