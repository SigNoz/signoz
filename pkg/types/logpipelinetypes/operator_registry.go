package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
)

// operatorVariants lists every operator type; adding an operator means adding its variant here.
var operatorVariants = []operatorVariant{
	{spec: RemoveSpec{}, schema: operatorRemove{}, schemaRef: "#/components/schemas/LogpipelinetypesOperatorRemove"},
}

type OperatorSpec interface {
	OperatorType() OperatorType
	// Validate returns every problem with the spec; paths are relative to it.
	Validate() []FieldError
}

type FieldError struct {
	Path    string `json:"path"`
	Message string `json:"message"`
}

func (field FieldError) String() string {
	if field.Path == "" {
		return field.Message
	}

	return field.Path + ": " + field.Message
}

type operatorVariant struct {
	spec      OperatorSpec
	schema    any
	schemaRef string
}

func (variant operatorVariant) operatorType() OperatorType {
	return variant.spec.OperatorType()
}

func (variant operatorVariant) decode(data []byte) (OperatorSpec, *FieldError) {
	spec := reflect.New(reflect.TypeOf(variant.spec))
	if field := decodeStrict(data, spec.Interface(), variant.operatorType().StringValue()); field != nil {
		return nil, field
	}

	return spec.Elem().Interface().(OperatorSpec), nil
}

func lookupVariant(operatorType OperatorType) (operatorVariant, bool) {
	for _, variant := range operatorVariants {
		if variant.operatorType() == operatorType {
			return variant, true
		}
	}

	return operatorVariant{}, false
}

// decodeStrict rejects unknown fields. Its messages avoid the phrase "unknown field",
// which the request binding would rewrite with the outer struct's field names.
func decodeStrict(data []byte, target any, subject string) *FieldError {
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()

	err := decoder.Decode(target)
	if err == nil {
		return nil
	}

	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		return &FieldError{Path: typeErr.Field, Message: "must be " + jsonTypeName(typeErr.Type)}
	}

	if field, ok := strings.CutPrefix(err.Error(), "json: unknown field "); ok {
		return &FieldError{Path: strings.Trim(field, `"`), Message: "is not a field of " + subject}
	}

	return &FieldError{Message: err.Error()}
}

func jsonTypeName(t reflect.Type) string {
	switch t.Kind() {
	case reflect.Bool:
		return "a boolean"
	case reflect.String:
		return "a string"
	case reflect.Slice, reflect.Array:
		return "an array"
	case reflect.Map, reflect.Struct:
		return "an object"
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64,
		reflect.Float32, reflect.Float64:
		return "a number"
	default:
		return "a " + t.String()
	}
}

func newFieldErrorsError(fields []FieldError) error {
	messages := make([]string, len(fields))
	for i, field := range fields {
		messages[i] = field.String()
	}

	return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s", messages[0]).WithAdditional(messages[1:]...)
}

func (field FieldError) withPrefix(prefix string) FieldError {
	if field.Path == "" {
		return FieldError{Path: prefix, Message: field.Message}
	}
	if strings.HasPrefix(field.Path, "[") {
		return FieldError{Path: prefix + field.Path, Message: field.Message}
	}

	return FieldError{Path: prefix + "." + field.Path, Message: field.Message}
}
