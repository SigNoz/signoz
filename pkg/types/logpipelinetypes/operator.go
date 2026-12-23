package logpipelinetypes

type Operator struct {
	Type    string         `json:"type" required:"true" description:"The kind of operator."`
	Name    string         `json:"name" required:"true" description:"The name of the operator, unique within the pipeline."`
	Enabled *bool          `json:"enabled" required:"true" nullable:"false" description:"Only an enabled operator runs; a disabled one is saved but skipped."`
	Spec    map[string]any `json:"spec" required:"true" nullable:"false" description:"The settings of the operator. Its fields depend on type."`
}

func (operator Operator) validate(idx int) error {
	if operator.Type == "" {
		return newInvalidInputf("spec.operators[%d].type: is required", idx)
	}
	if operator.Name == "" {
		return newInvalidInputf("spec.operators[%d].name: is required", idx)
	}
	if operator.Enabled == nil {
		return newInvalidInputf("spec.operators[%d].enabled: is required", idx)
	}
	if operator.Spec == nil {
		return newInvalidInputf("spec.operators[%d].spec: is required", idx)
	}

	return nil
}
