package logpipelinetypes

import "github.com/SigNoz/signoz/pkg/types/pipelinetypes"

var registeredOperators = []Operator{
	operatorGrokParser{},
	operatorRegexParser{},
	operatorJSONParser{},
	operatorTraceParser{},
	operatorTimeParser{},
	operatorSeverityParser{},
	operatorAdd{},
	operatorRemove{},
	operatorMove{},
	operatorCopy{},
}

type Operator interface {
	operatorKind() OperatorKind
	schemaName() string
	newSpec() OperatorSpec
}

type OperatorSpec interface {
	Validate() error

	// Compile returns the stanza operators of a valid spec. Helper operators get
	// ids derived from id.
	Compile(id string, compileContext CompileContext) ([]pipelinetypes.PipelineOperator, error)
}

func lookupOperator(operatorKind OperatorKind) (Operator, bool) {
	for _, operator := range registeredOperators {
		if operator.operatorKind() == operatorKind {
			return operator, true
		}
	}

	return nil, false
}
