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

// BindJSONFrom is for UnmarshalJSONFrom methods: it decodes the next value with
// the options of the decode that called the method, so a type is as strict as
// its caller. Decoding straight from decoder instead masks nested errors once
// duplicate names are rejected. Unknown fields follow opts alone, never the
// caller, so each type keeps deciding that for itself.
func BindJSONFrom(decoder *jsontext.Decoder, obj any, opts ...BindBodyOption) error {
	bindBodyOptions := newBindBodyOptions(opts...)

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
