package coretypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestManagedRoleAuthClientTransactions(t *testing.T) {
	testCases := []struct {
		name          string
		roleName      string
		expectedVerbs []string
	}{
		{name: "Admin_AllVerbs", roleName: SigNozAdminRoleName, expectedVerbs: []string{"read", "list", "create", "update", "delete"}},
		{name: "Editor_NoVerbs", roleName: SigNozEditorRoleName},
		{name: "Viewer_NoVerbs", roleName: SigNozViewerRoleName},
		{name: "Anonymous_NoVerbs", roleName: SigNozAnonymousRoleName},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			verbs := make([]string, 0)
			for _, transaction := range ManagedRoleToTransactions[testCase.roleName] {
				if transaction.Object.Resource.Kind != KindAuthClient {
					continue
				}

				assert.Equal(t, TypeMetaResource, transaction.Object.Resource.Type)
				assert.Equal(t, WildCardSelectorString, transaction.Object.Selector.String())
				verbs = append(verbs, transaction.Verb.StringValue())
			}

			assert.ElementsMatch(t, testCase.expectedVerbs, verbs)
		})
	}
}
