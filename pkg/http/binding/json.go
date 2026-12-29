package binding

import (
	"io"

	"github.com/SigNoz/signoz/pkg/jsonschema"
)

var _ BindingBody = (*jsonBinding)(nil)

type jsonBinding struct{}

func (binding *jsonBinding) BindBody(body io.Reader, obj any, opts ...jsonschema.UnmarshalOption) error {
	return jsonschema.Unmarshal(body, obj, opts...)
}
