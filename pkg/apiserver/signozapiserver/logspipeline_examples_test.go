package signozapiserver

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/logspipelinetypes"
	"github.com/stretchr/testify/require"
)

func TestLogsPipelineExamplesAreValidPayloads(t *testing.T) {
	for _, example := range postableLogsPipelineExamples() {
		t.Run("create/"+example.Name, func(t *testing.T) {
			raw, err := json.Marshal(example.Value)
			require.NoError(t, err)
			var postable logspipelinetypes.PostablePipeline
			require.NoError(t, json.Unmarshal(raw, &postable))
			require.NoError(t, postable.Validate())
		})
	}
	for _, example := range updatableLogsPipelineExamples() {
		t.Run("update/"+example.Name, func(t *testing.T) {
			raw, err := json.Marshal(example.Value)
			require.NoError(t, err)
			var updatable logspipelinetypes.UpdatablePipeline
			require.NoError(t, json.Unmarshal(raw, &updatable))
			require.NoError(t, updatable.Validate())
		})
	}
}
