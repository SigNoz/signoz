package logpipelinetypes

import (
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

func validPostableLogPipeline() *PostableLogPipeline {
	enabled := true
	return &PostableLogPipeline{
		Name:        "checkout",
		DisplayName: "Checkout",
		Filter:      `resource.service.name = 'checkout'`,
		Spec: LogPipelineSpec{Operators: []LogPipelineOperator{
			{Name: "drop-password", Enabled: &enabled, Config: OperatorEnvelope{Kind: OperatorKindRemove, Spec: RemoveSpec{Field: telemetrytypes.TelemetryFieldKey{Name: "password", FieldContext: telemetrytypes.FieldContextAttribute}}}},
		}},
	}
}

func TestPostableLogPipelineValidate(t *testing.T) {
	testCases := []struct {
		name   string
		change func(*PostableLogPipeline)
		errMsg string
	}{
		{name: "Valid", change: func(*PostableLogPipeline) {}},
		{name: "NoOperators_Valid", change: func(p *PostableLogPipeline) { p.Spec.Operators = []LogPipelineOperator{} }},
		{name: "LongestName_Valid", change: func(p *PostableLogPipeline) { p.Name = strings.Repeat("a", 63) }},
		{name: "GenerateName_Valid", change: func(p *PostableLogPipeline) { p.Name, p.GenerateName = "", true }},
		{name: "NameAndGenerateName", change: func(p *PostableLogPipeline) { p.GenerateName = true }, errMsg: "name: must be empty"},
		{name: "NoName", change: func(p *PostableLogPipeline) { p.Name = "" }, errMsg: "name: is required"},
		{name: "NameTooLong", change: func(p *PostableLogPipeline) { p.Name = strings.Repeat("a", 64) }, errMsg: "name: must be no more than 63"},
		{name: "NameNotDNSLabel", change: func(p *PostableLogPipeline) { p.Name = "My LogPipeline" }, errMsg: "name: a lowercase RFC 1123 label"},
		{name: "BlankDisplayName", change: func(p *PostableLogPipeline) { p.DisplayName = " " }, errMsg: "displayName: is required"},
		{name: "BlankFilter", change: func(p *PostableLogPipeline) { p.Filter = " " }, errMsg: "filter: is required"},
		{name: "NilOperators", change: func(p *PostableLogPipeline) { p.Spec.Operators = nil }, errMsg: "spec.operators: is required"},
		{name: "OperatorNoKind", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Config.Kind = OperatorKind{} }, errMsg: "spec.operators[0].config.kind: is required"},
		{name: "OperatorEmptyNames_Valid", change: func(p *PostableLogPipeline) {
			p.Spec.Operators[0].Name = ""
			p.Spec.Operators = append(p.Spec.Operators, p.Spec.Operators[0])
		}},
		{name: "OperatorNoEnabled", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Enabled = nil }, errMsg: "spec.operators[0].enabled: is required"},
		{name: "OperatorNoSpec", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Config.Spec = nil }, errMsg: "spec.operators[0].config.spec: is required"},
		{name: "OperatorUnregisteredKind", change: func(p *PostableLogPipeline) {
			p.Spec.Operators[0].Config.Kind = OperatorKind{valuer.NewString("csv_parser")}
		}, errMsg: `spec.operators[0].config.kind: "csv_parser" is not an operator kind`},
		{name: "OperatorInvalidSpec", change: func(p *PostableLogPipeline) {
			p.Spec.Operators[0].Config.Spec = RemoveSpec{Field: telemetrytypes.TelemetryFieldKey{Name: "password", FieldContext: telemetrytypes.FieldContextScope}}
		}, errMsg: "spec.operators[0].config.spec.field.fieldContext: must be resource, attribute or body"},
		{name: "OperatorSpecNotOperatorSpec", change: func(p *PostableLogPipeline) {
			p.Spec.Operators[0].Config.Spec = map[string]any{}
		}, errMsg: "spec.operators[0].config.spec: is not a remove spec"},
		{name: "OperatorNameTwice", change: func(p *PostableLogPipeline) {
			p.Spec.Operators = append(p.Spec.Operators, p.Spec.Operators[0])
		}, errMsg: `spec.operators[1].name: "drop-password" is used by another operator`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := validPostableLogPipeline()
			testCase.change(postable)

			err := postable.Validate()
			if testCase.errMsg == "" {
				require.NoError(t, err)
				return
			}

			require.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestUpdatableLogPipelineValidate(t *testing.T) {
	valid := validPostableLogPipeline()

	testCases := []struct {
		name      string
		state     State
		updatedAt time.Time
		errMsg    string
	}{
		{name: "Enabled", state: StateEnabled, updatedAt: time.Now()},
		{name: "Disabled", state: StateDisabled, updatedAt: time.Now()},
		{name: "UnknownState", state: State{valuer.NewString("deleted")}, updatedAt: time.Now(), errMsg: "state: must be enabled or disabled"},
		{name: "NoState", updatedAt: time.Now(), errMsg: "state: must be enabled or disabled"},
		{name: "NoUpdatedAt", state: StateEnabled, errMsg: "updatedAt: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			updatable := UpdatableLogPipeline{DisplayName: valid.DisplayName, Filter: valid.Filter, Spec: valid.Spec, State: testCase.state, UpdatedAt: testCase.updatedAt}
			err := updatable.Validate()
			if testCase.errMsg == "" {
				require.NoError(t, err)
				return
			}

			require.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestUpdatableLogPipelinePositionValidate(t *testing.T) {
	first, second := valuer.GenerateUUID(), valuer.GenerateUUID()

	testCases := []struct {
		name      string
		updatable UpdatableLogPipelinePosition
		errMsg    string
	}{
		{name: "Valid", updatable: UpdatableLogPipelinePosition{IDs: []valuer.UUID{first, second}}},
		{name: "NilIDs", updatable: UpdatableLogPipelinePosition{}, errMsg: "ids: is required"},
		{name: "IDTwice", updatable: UpdatableLogPipelinePosition{IDs: []valuer.UUID{first, second, first}}, errMsg: "is listed more than once"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.updatable.Validate()
			if testCase.errMsg == "" {
				require.NoError(t, err)
				return
			}

			require.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestUpdatableLogPipelinePositionApply(t *testing.T) {
	a, b, c := valuer.GenerateUUID(), valuer.GenerateUUID(), valuer.GenerateUUID()
	// c sits after a gap left by a delete.
	pipelines := []*LogPipeline{
		{Identifiable: types.Identifiable{ID: a}, Position: 0},
		{Identifiable: types.Identifiable{ID: b}, Position: 1},
		{Identifiable: types.Identifiable{ID: c}, Position: 3},
	}

	testCases := []struct {
		name     string
		ids      []valuer.UUID
		expected []*LogPipelineMove
		errMsg   string
	}{
		{name: "Reordered", ids: []valuer.UUID{c, a, b}, expected: []*LogPipelineMove{{ID: c, From: 3, To: 0}, {ID: a, From: 0, To: 1}, {ID: b, From: 1, To: 2}}},
		{name: "SameOrder_ClosesGap", ids: []valuer.UUID{a, b, c}, expected: []*LogPipelineMove{{ID: c, From: 3, To: 2}}},
		{name: "MissingID", ids: []valuer.UUID{a, b}, errMsg: "must list every pipeline"},
		{name: "UnknownID", ids: []valuer.UUID{a, b, c, valuer.GenerateUUID()}, errMsg: "ids[3]: no pipeline with id"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			moves, err := (&UpdatableLogPipelinePosition{IDs: testCase.ids}).Apply(pipelines)
			if testCase.errMsg != "" {
				require.ErrorContains(t, err, testCase.errMsg)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.expected, moves)
		})
	}
}
