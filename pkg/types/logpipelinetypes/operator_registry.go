package logpipelinetypes

import (
	"bytes"
	"encoding/json"
	"reflect"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	CategoryTransform = Category{valuer.NewString("transform")}
)

// operatorDefinitions is the registry: listing a definition here is the only step to
// add an operator. Order is the order clients show them in.
var operatorDefinitions = []Definition{
	removeDefinition,
}

type Category struct {
	valuer.String
}

type Definition interface {
	Type() OperatorType
	Title() string
	Description() string
	Category() Category
	NewSpec() OperatorSpec

	decode(data []byte) (OperatorSpec, *FieldError)
	owns(spec any) bool
	jsonSchemaVariant() any
	jsonSchemaRef() string
}

type OperatorSpec interface {
	// Validate returns every problem with the spec; paths are relative to it.
	Validate() []FieldError
}

type FieldError struct {
	Path    string `json:"path"`
	Message string `json:"message"`
}

func Definitions() []Definition {
	return slices.Clone(operatorDefinitions)
}

func (field FieldError) String() string {
	if field.Path == "" {
		return field.Message
	}

	return field.Path + ": " + field.Message
}

type definition[S OperatorSpec] struct {
	operatorType OperatorType
	title        string
	description  string
	category     Category
	newSpec      func() S
}

func newDefinition[S OperatorSpec](operatorType OperatorType, title string, description string, category Category, newSpec func() S) Definition {
	return definition[S]{
		operatorType: operatorType,
		title:        title,
		description:  description,
		category:     category,
		newSpec:      newSpec,
	}
}

func (d definition[S]) Type() OperatorType    { return d.operatorType }
func (d definition[S]) Title() string         { return d.title }
func (d definition[S]) Description() string   { return d.description }
func (d definition[S]) Category() Category    { return d.category }
func (d definition[S]) NewSpec() OperatorSpec { return d.newSpec() }

func (d definition[S]) decode(data []byte) (OperatorSpec, *FieldError) {
	spec := d.newSpec()
	if field := decodeStrict(data, &spec, d.operatorType.StringValue()); field != nil {
		return nil, field
	}

	return spec, nil
}

func (d definition[S]) owns(spec any) bool {
	_, ok := spec.(S)
	return ok
}

func (d definition[S]) jsonSchemaVariant() any {
	return OperatorVariant[S]{Type: d.operatorType.StringValue()}
}

// jsonSchemaRef follows how the OpenAPI reflector names a generic instance.
func (d definition[S]) jsonSchemaRef() string {
	return "#/components/schemas/LogpipelinetypesOperatorVariantGithubComSigNozSignozPkgTypesLogpipelinetypes" + reflect.TypeFor[S]().Name()
}

func lookupDefinition(operatorType OperatorType) (Definition, bool) {
	for _, definition := range operatorDefinitions {
		if definition.Type() == operatorType {
			return definition, true
		}
	}

	return nil, false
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
