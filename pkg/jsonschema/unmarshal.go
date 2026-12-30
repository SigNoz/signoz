package jsonschema

import (
	"encoding/json"
	"encoding/json/jsontext"
	jsonv2 "encoding/json/v2"
	"io"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

const (
	ErrMessageInvalidJSON  string = "request body contains invalid JSON, please verify the format and try again."
	ErrMessageInvalidField string = "request body contains invalid field value"
)

var (
	ErrCodeInvalidRequestBody  = errors.MustNewCode("invalid_request_body")
	ErrCodeInvalidRequestField = errors.MustNewCode("invalid_request_field")
)

type UnmarshalOption func(*unmarshalOptions)

func WithDisallowUnknownFields(disallowUnknownFields bool) UnmarshalOption {
	return func(options *unmarshalOptions) {
		options.DisallowUnknownFields = disallowUnknownFields
	}
}

func WithUnknownFieldContext(context string) UnmarshalOption {
	return func(options *unmarshalOptions) {
		options.UnknownFieldContext = context
	}
}

// WithUseNumber is not supported by UnmarshalV2 and UnmarshalFrom.
func WithUseNumber(useNumber bool) UnmarshalOption {
	return func(options *unmarshalOptions) {
		options.UseNumber = useNumber
	}
}

func Unmarshal(reader io.Reader, obj any, opts ...UnmarshalOption) error {
	unmarshalOptions := newUnmarshalOptions(opts...)

	decoder := json.NewDecoder(reader)

	if unmarshalOptions.DisallowUnknownFields {
		decoder.DisallowUnknownFields()
	}

	if unmarshalOptions.UseNumber {
		decoder.UseNumber()
	}

	if err := decoder.Decode(obj); err != nil {
		return newUnmarshalError(err, obj, unmarshalOptions)
	}

	return nil
}

// UnmarshalV2 rejects duplicate object keys and matches field names case-sensitively.
func UnmarshalV2(reader io.Reader, obj any, opts ...UnmarshalOption) error {
	unmarshalOptions := newUnmarshalOptions(opts...)

	err := jsonv2.UnmarshalRead(
		reader,
		obj,
		json.DefaultOptionsV1(),
		jsontext.AllowDuplicateNames(false),
		jsonv2.MatchCaseInsensitiveNames(false),
		jsonv2.RejectUnknownMembers(unmarshalOptions.DisallowUnknownFields),
	)
	if err != nil {
		return newUnmarshalError(err, obj, unmarshalOptions)
	}

	return nil
}

// UnmarshalFrom decodes a type inside its UnmarshalJSONFrom method.
// The caller's Unmarshal or UnmarshalV2 decides duplicate keys and name case.
// The type's opts decide unknown fields because they currently disagree.
func UnmarshalFrom(decoder *jsontext.Decoder, obj any, opts ...UnmarshalOption) error {
	unmarshalOptions := newUnmarshalOptions(opts...)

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
		jsonv2.RejectUnknownMembers(unmarshalOptions.DisallowUnknownFields),
	)
	if err != nil {
		return newUnmarshalError(err, obj, unmarshalOptions)
	}

	return nil
}

type unmarshalOptions struct {
	DisallowUnknownFields bool
	UseNumber             bool
	UnknownFieldContext   string
}

func newUnmarshalOptions(opts ...UnmarshalOption) *unmarshalOptions {
	unmarshalOptions := &unmarshalOptions{
		DisallowUnknownFields: false,
		UseNumber:             false,
	}

	for _, opt := range opts {
		opt(unmarshalOptions)
	}

	return unmarshalOptions
}

func newUnmarshalError(err error, obj any, unmarshalOptions *unmarshalOptions) error {
	var syntaxError *json.SyntaxError
	var unmarshalError *json.InvalidUnmarshalError
	var unmarshalTypeError *json.UnmarshalTypeError

	if errors.As(err, &syntaxError) || errors.As(err, &unmarshalError) || errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return errors.
			New(errors.TypeInvalidInput, ErrCodeInvalidRequestBody, ErrMessageInvalidJSON).
			WithAdditional(err.Error())
	}

	if errors.As(err, &unmarshalTypeError) {
		if unmarshalTypeError.Field != "" {
			return errors.
				New(errors.TypeInvalidInput, ErrCodeInvalidRequestField, ErrMessageInvalidField).
				WithAdditional("value of type '" + unmarshalTypeError.Value + "' was received for field '" + unmarshalTypeError.Field + "', try sending '" + unmarshalTypeError.Type.String() + "' instead?")
		}

		return errors.
			New(errors.TypeInvalidInput, ErrCodeInvalidRequestField, ErrMessageInvalidField).
			WithAdditional("value of type '" + unmarshalTypeError.Value + "' was received, try sending '" + unmarshalTypeError.Type.String() + "' instead?")
	}

	// DisallowUnknownFields surfaces a bare `json: unknown field "x"`; turn it
	// into a structured invalid-input error with did-you-mean/valid-reference
	// suggestions drawn from obj's own JSON field names. Gated on the strict
	// flag so an already-structured "unknown field" error bubbling up from a
	// nested UnmarshalJSON is passed through unchanged, not re-wrapped here with
	// the wrong (outer) field set.
	if unmarshalOptions.DisallowUnknownFields && strings.Contains(err.Error(), "unknown field") {
		if field := extractUnknownField(err.Error()); field != "" {
			message := "unknown field %q"
			if unmarshalOptions.UnknownFieldContext != "" {
				message = "unknown field %q in " + unmarshalOptions.UnknownFieldContext
			}

			return errors.
				NewInvalidInputf(errors.CodeInvalidInput, message, field).
				WithSuggestions(errors.NewSuggestionsOnLevenshteinDistance(field, errors.NounFields, JSONFieldNames(obj))...)
		}
	}

	return err
}

// extractUnknownField pulls fieldname out of a `json: unknown field "fieldname"`
// decoder message, or returns "" when the message has no quoted field.
func extractUnknownField(errMsg string) string {
	parts := strings.Split(errMsg, `"`)

	if len(parts) >= 2 {
		return parts[1]
	}

	return ""
}
