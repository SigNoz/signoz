package logspipelinetypes

import (
	"bytes"
	"encoding/json"
)

type Operator struct {
	Type    string         `json:"type" required:"true" description:"The kind of operator."`
	Name    string         `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled bool           `json:"enabled" default:"true" description:"A disabled operator is saved but skipped. Defaults to true."`
	Spec    map[string]any `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on type."`
}

func (operator *Operator) UnmarshalJSON(data []byte) error {
	type alias Operator
	decoded := alias{Enabled: true}

	// The strictness of the outer decoder does not reach a custom UnmarshalJSON.
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&decoded); err != nil {
		return err
	}

	*operator = Operator(decoded)
	return nil
}

func (operator Operator) validate(idx int) error {
	if operator.Type == "" {
		return newInvalidInputf("spec.operators[%d].type: is required", idx)
	}
	if operator.Name == "" {
		return newInvalidInputf("spec.operators[%d].name: is required", idx)
	}
	if operator.Spec == nil {
		return newInvalidInputf("spec.operators[%d].spec: is required", idx)
	}

	return nil
}
