package logpipelinetypes

var registeredOperators = []Operator{
	operatorRemove{},
}

type Operator interface {
	operatorKind() OperatorKind
	schemaName() string
	newSpec() OperatorSpec
}

type OperatorSpec interface {
	Validate() error
}

func lookupOperator(kind OperatorKind) (Operator, bool) {
	for _, operator := range registeredOperators {
		if operator.operatorKind() == kind {
			return operator, true
		}
	}

	return nil, false
}
