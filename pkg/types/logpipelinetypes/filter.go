package logpipelinetypes

import (
	"regexp"

	baseplate "github.com/SigNoz/baseplate.go/expr"

	"github.com/SigNoz/signoz/pkg/errors"
)

// The fields of a log record. Under resource and attribute a dotted key is one key.
var filterReferencePattern = regexp.MustCompile(`^((resource|attribute)[.\[].*|body([.\[].*)?|severity_text|severity_number)$`)

// validateFilter compiles filter as the collector does, and checks that it
// reads only the fields of a log record.
func validateFilter(filter string) error {
	// Has to match the env the collector compiles filters with.
	env := baseplate.TypedDynamic().FlatKeys("resource", "attribute").CaseInsensitiveContains()

	program, err := baseplate.Compile(filter, env)
	if err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s", err.Error())
	}

	for _, reference := range program.References() {
		if !filterReferencePattern.MatchString(reference) {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "filter: %s: fields are resource.<key>, attribute.<key>, body, body.<path>, severity_text and severity_number", reference)
		}
	}

	return nil
}
