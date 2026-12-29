package binding

import (
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/jsonschema"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestJSONV2Binding_BindBody(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		want    string
		wantErr bool
	}{
		{name: "ExactKey_Bound", body: `{"name":"door"}`, want: "door"},
		{name: "CaseVariantKey_NotBound", body: `{"NAME":"door"}`, want: ""},
		{name: "DuplicateKey_Rejected", body: `{"name":"door","name":"window"}`, wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			obj := new(widget)
			err := JSONV2.BindBody(strings.NewReader(testCase.body), obj)
			if testCase.wantErr {
				require.Error(t, err)

				_, code, _, _, _, _ := errors.Unwrapb(err)
				assert.Equal(t, jsonschema.ErrCodeInvalidRequestBody, code)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.want, obj.Name)
		})
	}
}
