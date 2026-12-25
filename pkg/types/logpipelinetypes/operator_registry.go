package logpipelinetypes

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
	operatorRetain{},
}

type Operator interface {
	operatorKind() OperatorKind
	schemaName() string
	newSpec() OperatorSpec
}

type OperatorSpec interface {
	Validate() error
}

func lookupOperator(operatorKind OperatorKind) (Operator, bool) {
	for _, operator := range registeredOperators {
		if operator.operatorKind() == operatorKind {
			return operator, true
		}
	}

	return nil, false
}
