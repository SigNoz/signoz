package binding

import (
	"encoding/json"
	"encoding/json/jsontext"
	jsonv2 "encoding/json/v2"
	"io"
)

var _ BindingBody = (*jsonV2Binding)(nil)

type jsonV2Binding struct{}

// WithUseNumber is not supported.
func (binding *jsonV2Binding) BindBody(body io.Reader, obj any, opts ...BindBodyOption) error {
	bindBodyOptions := newBindBodyOptions(opts...)

	err := jsonv2.UnmarshalRead(
		body,
		obj,
		json.DefaultOptionsV1(),
		jsontext.AllowDuplicateNames(false),
		jsonv2.MatchCaseInsensitiveNames(false),
		jsonv2.RejectUnknownMembers(bindBodyOptions.DisallowUnknownFields),
	)
	if err != nil {
		return newBindBodyError(err, obj, bindBodyOptions)
	}

	return nil
}

// BindJSONFrom decodes a type inside its UnmarshalJSONFrom method.
// The handler's binding decides duplicate keys and name case.
// The type's opts decide unknown fields because they currently disagree.
func BindJSONFrom(decoder *jsontext.Decoder, obj any, opts ...BindBodyOption) error {
	bindBodyOptions := newBindBodyOptions(opts...)

	// jsonv2.UnmarshalDecode(decoder, obj) would hide nested decode errors.
	value, err := decoder.ReadValue()
	if err != nil {
		return err
	}

	err = jsonv2.Unmarshal(
		value,
		obj,
		decoder.Options(),
		json.ReportErrorsWithLegacySemantics(true),
		jsonv2.RejectUnknownMembers(bindBodyOptions.DisallowUnknownFields),
	)
	if err != nil {
		return newBindBodyError(err, obj, bindBodyOptions)
	}

	return nil
}
