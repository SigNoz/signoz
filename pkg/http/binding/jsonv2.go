package binding

import (
	"io"

	"github.com/SigNoz/signoz/pkg/jsonschema"
)

var _ BindingBody = (*jsonV2Binding)(nil)

type jsonV2Binding struct{}

func (binding *jsonV2Binding) BindBody(body io.Reader, obj any, opts ...jsonschema.UnmarshalOption) error {
	return jsonschema.UnmarshalV2(body, obj, opts...)
}
