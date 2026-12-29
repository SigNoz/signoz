package signozapiserver

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
)

func TestLogPipelineExamplesAreValidPayloads(t *testing.T) {
	for _, example := range postableLogPipelineExamples() {
		t.Run("create/"+example.Name, func(t *testing.T) {
			raw, err := json.Marshal(example.Value)
			require.NoError(t, err)

			var postable logpipelinetypes.PostableLogPipeline
			require.NoError(t, json.Unmarshal(raw, &postable))
			require.NoError(t, postable.Validate())
		})
	}

	for _, example := range updatableLogPipelineExamples() {
		t.Run("update/"+example.Name, func(t *testing.T) {
			raw, err := json.Marshal(example.Value)
			require.NoError(t, err)

			var updatable logpipelinetypes.UpdatableLogPipeline
			require.NoError(t, json.Unmarshal(raw, &updatable))
			require.NoError(t, updatable.Validate())
		})
	}
}
