package binding

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type widget struct {
	Name string `json:"name"`
}

func TestJSONBinding_BindBody(t *testing.T) {
	testCases := []struct {
		name string
		body string
		want string
	}{
		{name: "ExactKey_Bound", body: `{"name":"door"}`, want: "door"},
		{name: "CaseVariantKey_Bound", body: `{"NAME":"gate"}`, want: "gate"},
		{name: "DuplicateKey_LastWins", body: `{"name":"door","name":"window"}`, want: "window"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			obj := new(widget)
			require.NoError(t, JSON.BindBody(strings.NewReader(testCase.body), obj))

			assert.Equal(t, testCase.want, obj.Name)
		})
	}
}
