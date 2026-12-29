package jsonschema

import (
	"encoding/json"
	"encoding/json/jsontext"
	"io"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type s struct {
	A int `json:"a"`
}

func (req *s) UnmarshalJSON(b []byte) error {
	type Alias s

	var temp Alias
	if err := json.Unmarshal(b, &temp); err != nil {
		return err
	}

	if temp.A <= 10 {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "a must be greater than 10")
	}

	*req = s(temp)
	return nil
}

type n struct {
	S s `json:"s"`
}

func TestUnmarshal_Errors(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		obj     any
		opts    []UnmarshalOption
		code    errors.Code
		message string
		a       []string
	}{
		{name: "Empty", body: "", opts: nil, obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{io.EOF.Error()}},
		{name: "String", body: "invalid json", opts: nil, obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"invalid character 'i' looking for beginning of value"}},
		{name: "Invalid", body: `{"a":"b}`, opts: nil, obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{io.ErrUnexpectedEOF.Error()}},
		{name: "CustomValid", body: `{"a":9}`, opts: nil, obj: new(s), code: errors.CodeInvalidInput, message: "a must be greater than 10", a: []string{}},
		{name: "CustomInvalidJSON", body: `{"a:9}`, opts: nil, obj: new(s), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{io.ErrUnexpectedEOF.Error()}},
		{name: "CustomMismatchedType", body: `{"a":"b"}`, opts: nil, obj: new(s), code: ErrCodeInvalidRequestField, message: ErrMessageInvalidField, a: []string{`value of type 'string' was received for field 'a', try sending 'int' instead?`}},
		{name: "CustomNestedMismatchedType", body: `{"s":{"a":"b"}}`, opts: nil, obj: new(n), code: ErrCodeInvalidRequestField, message: ErrMessageInvalidField, a: []string{`value of type 'string' was received for field 'a', try sending 'int' instead?`}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := Unmarshal(strings.NewReader(testCase.body), testCase.obj, testCase.opts...)
			assert.Error(t, err)

			typ, c, m, _, _, _ := errors.Unwrapb(err)
			assert.Equal(t, errors.TypeInvalidInput, typ)
			assert.Equal(t, testCase.code, c)
			assert.Equal(t, testCase.message, m)

			messages := []string{}
			for _, additional := range errors.AsJSON(err).Errors {
				messages = append(messages, additional.Message)
			}
			assert.ElementsMatch(t, testCase.a, messages)
		})
	}
}

type widget struct {
	Name  string `json:"name"`
	Color string `json:"color"`
}

func TestUnmarshal_UnknownFieldSuggestions(t *testing.T) {
	testCases := []struct {
		name        string
		body        string
		opts        []UnmarshalOption
		message     string
		suggestions []string
	}{
		{
			name:        "NoNearMatch",
			body:        `{"shape":"round"}`,
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true)},
			message:     `unknown field "shape"`,
			suggestions: []string{"valid fields are `name`, `color`"},
		},
		{
			name:        "WithContext",
			body:        `{"shape":"round"}`,
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true), WithUnknownFieldContext("widget spec")},
			message:     `unknown field "shape" in widget spec`,
			suggestions: []string{"valid fields are `name`, `color`"},
		},
		{
			name:        "NearMatch",
			body:        `{"nam":"x"}`,
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true)},
			message:     `unknown field "nam"`,
			suggestions: []string{"did you mean: `name`", "valid fields are `name`, `color`"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := Unmarshal(strings.NewReader(testCase.body), &widget{}, testCase.opts...)
			assert.Error(t, err)

			_, c, m, _, _, _ := errors.Unwrapb(err)

			if testCase.message != "" {
				assert.Equal(t, errors.CodeInvalidInput, c)
				assert.Equal(t, testCase.message, m)
			}

			assert.Equal(t, testCase.suggestions, errors.AsJSON(err).Suggestions)
		})
	}
}

type structuredUnknownField struct{}

func (*structuredUnknownField) UnmarshalJSON([]byte) error {
	return errors.
		NewInvalidInputf(errors.CodeInvalidInput, "unknown field %q in inner spec", "foo").
		WithSuggestions("did you mean: `bar`")
}

// A non-strict Unmarshal must pass through an already-structured "unknown field"
// error returned by a nested UnmarshalJSON, not re-wrap it with the outer field set.
func TestUnmarshal_PassesThroughStructuredUnknownField(t *testing.T) {
	err := Unmarshal(strings.NewReader(`{}`), &structuredUnknownField{})
	assert.Error(t, err)

	_, c, m, _, _, _ := errors.Unwrapb(err)
	assert.Equal(t, errors.CodeInvalidInput, c)
	assert.Equal(t, `unknown field "foo" in inner spec`, m)
	assert.Equal(t, []string{"did you mean: `bar`"}, errors.AsJSON(err).Suggestions)
}

type inherited struct {
	A int `json:"a"`
}

func (req *inherited) UnmarshalJSONFrom(decoder *jsontext.Decoder) error {
	type Alias inherited

	var temp Alias
	if err := UnmarshalFrom(decoder, &temp); err != nil {
		return err
	}

	if temp.A <= 10 {
		return errors.New(errors.TypeInvalidInput, errors.CodeInvalidInput, "a must be greater than 10")
	}

	*req = inherited(temp)
	return nil
}

type strictInherited struct {
	Name string `json:"name"`
}

func (req *strictInherited) UnmarshalJSONFrom(decoder *jsontext.Decoder) error {
	type Alias strictInherited

	var temp Alias
	if err := UnmarshalFrom(decoder, &temp, WithDisallowUnknownFields(true), WithUnknownFieldContext("inner spec")); err != nil {
		return err
	}

	*req = strictInherited(temp)
	return nil
}

type legacy struct {
	A int `json:"a"`
}

func (req *legacy) UnmarshalJSON(b []byte) error {
	type Alias legacy

	var temp Alias
	if err := json.Unmarshal(b, &temp); err != nil {
		return err
	}

	*req = legacy(temp)
	return nil
}

type envelope struct {
	RoleID    string          `json:"roleId"`
	Inherited *inherited      `json:"inherited"`
	Strict    strictInherited `json:"strict"`
	Legacy    legacy          `json:"legacy"`
	Raw       json.RawMessage `json:"raw"`
	Any       any             `json:"any"`
}

func TestUnmarshalV2_Errors(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		obj     any
		opts    []UnmarshalOption
		code    errors.Code
		message string
		a       []string
	}{
		{name: "Empty", body: "", obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"unexpected end of JSON input"}},
		{name: "String", body: "invalid json", obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"invalid character 'i' looking for beginning of value"}},
		{name: "Invalid", body: `{"a":"b}`, obj: &struct{}{}, code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"unexpected end of JSON input"}},
		{name: "TrailingData", body: `{"roleId":"a"}{"roleId":"b"}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"invalid character '{' after top-level value"}},
		{name: "DuplicateKey", body: `{"roleId":"a","roleId":"b"}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"duplicate object member name"}},
		{name: "DuplicateKeyInInherited", body: `{"inherited":{"a":11,"a":12}}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"duplicate object member name"}},
		{name: "DuplicateKeyInLegacy", body: `{"legacy":{"a":11,"a":12}}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"duplicate object member name"}},
		{name: "DuplicateKeyInRawMessage", body: `{"raw":{"x":[{"y":1,"y":2}]}}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"duplicate object member name"}},
		{name: "DuplicateKeyInAny", body: `{"any":{"x":1,"x":2}}`, obj: new(envelope), code: ErrCodeInvalidRequestBody, message: ErrMessageInvalidJSON, a: []string{"duplicate object member name"}},
		{name: "InheritedValidation", body: `{"inherited":{"a":9}}`, obj: new(envelope), code: errors.CodeInvalidInput, message: "a must be greater than 10", a: []string{}},
		{name: "InheritedCaseVariantNotBound", body: `{"inherited":{"A":11}}`, obj: new(envelope), code: errors.CodeInvalidInput, message: "a must be greater than 10", a: []string{}},
		{name: "InheritedMismatchedType", body: `{"inherited":{"a":"b"}}`, obj: new(envelope), code: ErrCodeInvalidRequestField, message: ErrMessageInvalidField, a: []string{`value of type 'string' was received for field 'a', try sending 'int' instead?`}},
		{name: "InheritedNotAnObject", body: `{"inherited":"b"}`, obj: new(envelope), code: ErrCodeInvalidRequestField, message: ErrMessageInvalidField, a: []string{`value of type 'string' was received, try sending 'jsonschema.Alias' instead?`}},
		{name: "MismatchedType", body: `{"roleId":1}`, obj: new(envelope), code: ErrCodeInvalidRequestField, message: ErrMessageInvalidField, a: []string{`value of type 'number' was received for field 'roleId', try sending 'string' instead?`}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := UnmarshalV2(strings.NewReader(testCase.body), testCase.obj, testCase.opts...)
			require.Error(t, err)

			typ, c, m, _, _, _ := errors.Unwrapb(err)
			assert.Equal(t, errors.TypeInvalidInput, typ)
			assert.Equal(t, testCase.code, c)
			assert.Equal(t, testCase.message, m)

			messages := []string{}
			for _, additional := range errors.AsJSON(err).Errors {
				messages = append(messages, additional.Message)
			}
			assert.ElementsMatch(t, testCase.a, messages)
		})
	}
}

func TestUnmarshalV2_MatchesNamesCaseSensitively(t *testing.T) {
	testCases := []struct {
		name   string
		body   string
		roleID string
		a      int
	}{
		{name: "ExactKeyWinsOverLaterCaseVariant", body: `{"roleId":"allowed","ROLEID":"forbidden"}`, roleID: "allowed"},
		{name: "ExactKeyWinsOverEarlierCaseVariant", body: `{"ROLEID":"forbidden","roleId":"allowed"}`, roleID: "allowed"},
		{name: "CaseVariantAloneNotBound", body: `{"ROLEID":"forbidden"}`, roleID: ""},
		{name: "KelvinSignNotFolded", body: "{\"inherited\":{\"a\":11},\"legacy\":{\"a\":1},\"\u212Aey\":1}", a: 11},
		{name: "InheritedExactKeyWins", body: `{"inherited":{"a":11,"A":99}}`, a: 11},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			obj := new(envelope)
			require.NoError(t, UnmarshalV2(strings.NewReader(testCase.body), obj))

			assert.Equal(t, testCase.roleID, obj.RoleID)
			if testCase.a != 0 {
				assert.Equal(t, testCase.a, obj.Inherited.A)
			}
		})
	}
}

func TestUnmarshalV2_UnknownFieldSuggestions(t *testing.T) {
	testCases := []struct {
		name        string
		body        string
		obj         any
		opts        []UnmarshalOption
		message     string
		suggestions []string
	}{
		{
			name:        "NoNearMatch",
			body:        `{"shape":"round"}`,
			obj:         &widget{},
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true)},
			message:     `unknown field "shape"`,
			suggestions: []string{"valid fields are `name`, `color`"},
		},
		{
			name:        "WithContext",
			body:        `{"shape":"round"}`,
			obj:         &widget{},
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true), WithUnknownFieldContext("widget spec")},
			message:     `unknown field "shape" in widget spec`,
			suggestions: []string{"valid fields are `name`, `color`"},
		},
		{
			name:        "CaseVariant",
			body:        `{"NAME":"x"}`,
			obj:         &widget{},
			opts:        []UnmarshalOption{WithDisallowUnknownFields(true)},
			message:     `unknown field "NAME"`,
			suggestions: []string{"did you mean: `name`", "valid fields are `name`, `color`"},
		},
		{
			name:        "InheritedStrict",
			body:        `{"strict":{"nam":"x"}}`,
			obj:         &envelope{},
			message:     `unknown field "nam" in inner spec`,
			suggestions: []string{"did you mean: `name`", "valid fields are `name`"},
		},
		{
			name:        "InheritedStrictCaseVariant",
			body:        `{"strict":{"NAME":"x"}}`,
			obj:         &envelope{},
			message:     `unknown field "NAME" in inner spec`,
			suggestions: []string{"did you mean: `name`", "valid fields are `name`"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := UnmarshalV2(strings.NewReader(testCase.body), testCase.obj, testCase.opts...)
			require.Error(t, err)

			_, c, m, _, _, _ := errors.Unwrapb(err)
			assert.Equal(t, errors.CodeInvalidInput, c)
			assert.Equal(t, testCase.message, m)
			assert.Equal(t, testCase.suggestions, errors.AsJSON(err).Suggestions)
		})
	}
}

func TestUnmarshalFrom_InheritsCallerOptions(t *testing.T) {
	body := `{"inherited":{"a":11,"A":99,"a":12},"strict":{"name":"x"}}`

	t.Run("V1CallerKeepsV1Semantics", func(t *testing.T) {
		obj := new(envelope)
		require.NoError(t, json.Unmarshal([]byte(body), obj))
		assert.Equal(t, 12, obj.Inherited.A)

		obj = new(envelope)
		require.NoError(t, Unmarshal(strings.NewReader(`{"inherited":{"A":99}}`), obj))
		assert.Equal(t, 99, obj.Inherited.A)
	})

	t.Run("V1CallerStillRejectsUnknownFieldsOfStrictType", func(t *testing.T) {
		err := json.Unmarshal([]byte(`{"strict":{"nam":"x"}}`), new(envelope))
		require.Error(t, err)

		_, _, m, _, _, _ := errors.Unwrapb(err)
		assert.Equal(t, `unknown field "nam" in inner spec`, m)
	})

	t.Run("V2CallerIsStrict", func(t *testing.T) {
		assert.Error(t, UnmarshalV2(strings.NewReader(body), new(envelope)))
	})
}
