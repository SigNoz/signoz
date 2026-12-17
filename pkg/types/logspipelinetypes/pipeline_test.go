package logspipelinetypes

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func validPostablePipeline() *PostablePipeline {
	return &PostablePipeline{
		Name:        "checkout",
		DisplayName: "Checkout",
		Filter:      `resource["service.name"] == "checkout"`,
		Spec: PipelineSpec{Operators: []Operator{
			{Type: "json_parser", Name: "parse-body", Enabled: true, Spec: map[string]any{}},
		}},
	}
}

func TestPostablePipelineValidate(t *testing.T) {
	testCases := []struct {
		name   string
		change func(*PostablePipeline)
		errMsg string
	}{
		{name: "Valid", change: func(*PostablePipeline) {}},
		{name: "NoOperators_Valid", change: func(p *PostablePipeline) { p.Spec.Operators = []Operator{} }},
		{name: "GenerateName_Valid", change: func(p *PostablePipeline) { p.Name, p.GenerateName = "", true }},
		{name: "LongestName_Valid", change: func(p *PostablePipeline) { p.Name = strings.Repeat("a", 63) }},
		{name: "NameAndGenerateName", change: func(p *PostablePipeline) { p.GenerateName = true }, errMsg: "name: must be empty"},
		{name: "NoName", change: func(p *PostablePipeline) { p.Name = "" }, errMsg: "name: is required"},
		{name: "NameTooLong", change: func(p *PostablePipeline) { p.Name = strings.Repeat("a", 64) }, errMsg: "name: must be no more than 63"},
		{name: "NameNotDNSLabel", change: func(p *PostablePipeline) { p.Name = "My Pipeline" }, errMsg: "name: a lowercase RFC 1123 label"},
		{name: "NameOrderReserved", change: func(p *PostablePipeline) { p.Name = "order" }, errMsg: `name: "order" is reserved`},
		{name: "NamePreviewReserved", change: func(p *PostablePipeline) { p.Name = "preview" }, errMsg: `name: "preview" is reserved`},
		{name: "BlankDisplayName", change: func(p *PostablePipeline) { p.DisplayName = " " }, errMsg: "displayName: is required"},
		{name: "BlankFilter", change: func(p *PostablePipeline) { p.Filter = " " }, errMsg: "filter: is required"},
		{name: "NilOperators", change: func(p *PostablePipeline) { p.Spec.Operators = nil }, errMsg: "spec.operators: is required"},
		{name: "OperatorNoType", change: func(p *PostablePipeline) { p.Spec.Operators[0].Type = "" }, errMsg: "spec.operators[0].type: is required"},
		{name: "OperatorNoName", change: func(p *PostablePipeline) { p.Spec.Operators[0].Name = "" }, errMsg: "spec.operators[0].name: is required"},
		{name: "OperatorNoSpec", change: func(p *PostablePipeline) { p.Spec.Operators[0].Spec = nil }, errMsg: "spec.operators[0].spec: is required"},
		{name: "OperatorNameTwice", change: func(p *PostablePipeline) {
			p.Spec.Operators = append(p.Spec.Operators, p.Spec.Operators[0])
		}, errMsg: `spec.operators[1].name: "parse-body" is used by another operator`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := validPostablePipeline()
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

func TestUpdatablePipelineValidate(t *testing.T) {
	valid := validPostablePipeline()
	updatable := UpdatablePipeline{DisplayName: valid.DisplayName, Filter: valid.Filter, Spec: valid.Spec, UpdatedAt: time.Now()}
	require.NoError(t, updatable.Validate())

	updatable.Name = "order"
	require.ErrorContains(t, updatable.Validate(), "is reserved")

	updatable.Name = ""
	updatable.UpdatedAt = time.Time{}
	require.ErrorContains(t, updatable.Validate(), "updatedAt: is required")
}

func TestUpdatablePipelineOrderValidate(t *testing.T) {
	testCases := []struct {
		name   string
		order  UpdatablePipelineOrder
		errMsg string
	}{
		{name: "Valid", order: UpdatablePipelineOrder{Names: []string{"a", "b"}, OrderHash: "hash"}},
		{name: "NilNames", order: UpdatablePipelineOrder{OrderHash: "hash"}, errMsg: "names: is required"},
		{name: "NameTwice", order: UpdatablePipelineOrder{Names: []string{"a", "b", "a"}, OrderHash: "hash"}, errMsg: `names[2]: "a" is listed more than once`},
		{name: "NoOrderHash", order: UpdatablePipelineOrder{Names: []string{"a"}}, errMsg: "orderHash: is required"},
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
