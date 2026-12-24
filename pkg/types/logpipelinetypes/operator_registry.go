package logpipelinetypes

var registeredOperators = []Operator{
	operatorRemove{},
}

// Operator is the OpenAPI schema of an OperatorEnvelope of one type, with what the
// envelope needs to expose and decode it.
type Operator interface {
	operatorType() OperatorType
	schemaName() string
	// newSpec returns a pointer to an empty spec to decode into.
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
