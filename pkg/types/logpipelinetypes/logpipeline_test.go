package logpipelinetypes

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func validPostableLogPipeline() *PostableLogPipeline {
	return &PostableLogPipeline{
		Name:        "checkout",
		DisplayName: "Checkout",
		Filter:      `resource["service.name"] == "checkout"`,
		Spec: LogPipelineSpec{Operators: []Operator{
			{Type: "json_parser", Name: "parse-body", Enabled: true, Spec: map[string]any{}},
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
		{name: "NoOperators_Valid", change: func(p *PostableLogPipeline) { p.Spec.Operators = []Operator{} }},
		{name: "LongestName_Valid", change: func(p *PostableLogPipeline) { p.Name = strings.Repeat("a", 63) }},
		{name: "GenerateName_Valid", change: func(p *PostableLogPipeline) { p.Name, p.GenerateName = "", true }},
		{name: "NameAndGenerateName", change: func(p *PostableLogPipeline) { p.GenerateName = true }, errMsg: "name: must be empty"},
		{name: "NoName", change: func(p *PostableLogPipeline) { p.Name = "" }, errMsg: "name: is required"},
		{name: "NameTooLong", change: func(p *PostableLogPipeline) { p.Name = strings.Repeat("a", 64) }, errMsg: "name: must be no more than 63"},
		{name: "NameNotDNSLabel", change: func(p *PostableLogPipeline) { p.Name = "My LogPipeline" }, errMsg: "name: a lowercase RFC 1123 label"},
		{name: "BlankDisplayName", change: func(p *PostableLogPipeline) { p.DisplayName = " " }, errMsg: "displayName: is required"},
		{name: "BlankFilter", change: func(p *PostableLogPipeline) { p.Filter = " " }, errMsg: "filter: is required"},
		{name: "NilOperators", change: func(p *PostableLogPipeline) { p.Spec.Operators = nil }, errMsg: "spec.operators: is required"},
		{name: "OperatorNoType", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Type = "" }, errMsg: "spec.operators[0].type: is required"},
		{name: "OperatorNoName", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Name = "" }, errMsg: "spec.operators[0].name: is required"},
		{name: "OperatorNoSpec", change: func(p *PostableLogPipeline) { p.Spec.Operators[0].Spec = nil }, errMsg: "spec.operators[0].spec: is required"},
		{name: "OperatorNameTwice", change: func(p *PostableLogPipeline) {
			p.Spec.Operators = append(p.Spec.Operators, p.Spec.Operators[0])
		}, errMsg: `spec.operators[1].name: "parse-body" is used by another operator`},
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
	updatable := UpdatableLogPipeline{DisplayName: valid.DisplayName, Filter: valid.Filter, Spec: valid.Spec, UpdatedAt: time.Now()}
	require.NoError(t, updatable.Validate())

	updatable.UpdatedAt = time.Time{}
	require.ErrorContains(t, updatable.Validate(), "updatedAt: is required")
}

func TestPatchableLogPipelineValidate(t *testing.T) {
	for _, state := range []State{StateEnabled, StateDisabled} {
		require.NoError(t, (&PatchableLogPipeline{State: state, UpdatedAt: time.Now()}).Validate())
	}

	assert.ErrorContains(t, (&PatchableLogPipeline{State: State{valuer.NewString("deleted")}, UpdatedAt: time.Now()}).Validate(), "state: must be enabled or disabled")
	require.ErrorContains(t, (&PatchableLogPipeline{UpdatedAt: time.Now()}).Validate(), "state: must be enabled or disabled")
	require.ErrorContains(t, (&PatchableLogPipeline{State: StateEnabled}).Validate(), "updatedAt: is required")
}

func TestUpdatableLogPipelineOrderValidate(t *testing.T) {
	first, second := valuer.GenerateUUID(), valuer.GenerateUUID()

	testCases := []struct {
		name   string
		order  UpdatableLogPipelineOrder
		errMsg string
	}{
		{name: "Valid", order: UpdatableLogPipelineOrder{IDs: []valuer.UUID{first, second}, OrderHash: "hash"}},
		{name: "NilIDs", order: UpdatableLogPipelineOrder{OrderHash: "hash"}, errMsg: "ids: is required"},
		{name: "IDTwice", order: UpdatableLogPipelineOrder{IDs: []valuer.UUID{first, second, first}, OrderHash: "hash"}, errMsg: "is listed more than once"},
		{name: "NoOrderHash", order: UpdatableLogPipelineOrder{IDs: []valuer.UUID{first}}, errMsg: "orderHash: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.order.Validate()
			if testCase.errMsg == "" {
				require.NoError(t, err)
				return
			}
			require.ErrorContains(t, err, testCase.errMsg)
		})
	}
}

func TestOperatorUnmarshalJSON(t *testing.T) {
	var operator Operator
	require.NoError(t, json.Unmarshal([]byte(`{"type":"move","name":"a","spec":{}}`), &operator))
	assert.True(t, operator.Enabled)

	require.NoError(t, json.Unmarshal([]byte(`{"type":"move","name":"a","enabled":false,"spec":{}}`), &operator))
	assert.False(t, operator.Enabled)

	require.ErrorContains(t, json.Unmarshal([]byte(`{"type":"move","name":"a","enable":false,"spec":{}}`), &operator), `unknown field "enable"`)
}
