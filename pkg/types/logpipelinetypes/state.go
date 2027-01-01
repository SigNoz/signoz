package logpipelinetypes

import (
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	StateEnabled  = State{valuer.NewString("enabled")}
	StateDisabled = State{valuer.NewString("disabled")}
)

type State struct {
	valuer.String
}

func (State) Enum() []any {
	return []any{
		StateEnabled,
		StateDisabled,
	}
}

func (state State) Validate() error {
	switch state {
	case StateEnabled, StateDisabled:
		return nil
	default:
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "state: must be enabled or disabled, got %q", state.StringValue())
	}
}
