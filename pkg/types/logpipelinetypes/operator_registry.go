package logpipelinetypes

var registeredOperators = []Operator{
	operatorRemove{},
}

type Operator interface {
	operatorType() OperatorType
	schemaName() string
	newSpec() OperatorSpec
}

type OperatorSpec interface {
	Validate() error
}

func lookupOperator(operatorType OperatorType) (Operator, bool) {
	for _, operator := range registeredOperators {
		if operator.operatorType() == operatorType {
			return operator, true
		}
	}

	return nil, false
}
