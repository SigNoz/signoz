package logspipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	StateEnabled  = State{valuer.NewString("enabled")}
	StateDisabled = State{valuer.NewString("disabled")}
	StateDeleted  = State{valuer.NewString("deleted")}
)

type State struct {
	valuer.String
}

func (State) Enum() []any {
	return []any{
		StateEnabled,
		StateDisabled,
		StateDeleted,
	}
}

func (state State) Validate() error {
	switch state {
	case StateEnabled, StateDisabled, StateDeleted:
		return nil
	default:
		return newInvalidInputf("state: must be enabled, disabled or deleted, got %q", state.StringValue())
	}
}
