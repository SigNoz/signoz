package logpipelinetypes

import (
	"bytes"
	"reflect"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/http/binding"
)

// operatorVariants lists every operator type: Go cannot enumerate the types that
// implement an interface, and decode and the OpenAPI oneOf both need the full set.
var operatorVariants = []operatorVariant{
	operatorRemove{},
}

type OperatorSpec interface {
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

// operatorVariant is the OpenAPI schema of an Operator of one type; its zero value
// also gives the type and the spec struct to decode into.
type operatorVariant interface {
	operatorType() OperatorType
	zeroSpec() OperatorSpec
}

func lookupVariant(operatorType OperatorType) (operatorVariant, bool) {
	for _, variant := range operatorVariants {
		if variant.operatorType() == operatorType {
			return variant, true
		}
	}

	return nil, false
}

func decodeSpec(variant operatorVariant, data []byte, path string) (OperatorSpec, error) {
	spec := reflect.New(reflect.TypeOf(variant.zeroSpec()))
	if err := decodeStrict(data, spec.Interface(), path); err != nil {
		return nil, err
	}

	return spec.Elem().Interface().(OperatorSpec), nil
}

func isSpecOf(variant operatorVariant, spec any) bool {
	return reflect.TypeOf(spec) == reflect.TypeOf(variant.zeroSpec())
}

// schemaRef follows how the OpenAPI reflector names a type of this package.
func schemaRef(variant operatorVariant) string {
	name := reflect.TypeOf(variant).Name()
	return "#/components/schemas/Logpipelinetypes" + strings.ToUpper(name[:1]) + name[1:]
}

func decodeStrict(data []byte, target any, path string) error {
	return binding.JSON.BindBody(bytes.NewReader(data), target, binding.WithDisallowUnknownFields(true), binding.WithUnknownFieldContext(path))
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
