package coretypes

import (
	"slices"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestAuthClientResourceAndManagedRole(t *testing.T) {
	assert.True(t, slices.Contains(Kinds, KindAuthClient))
	assert.Contains(t, Resources, ResourceMetaResourceAuthClient)
	assert.Contains(t, KindAuthClient.Enum(), any(KindAuthClient))
	assert.Equal(t, "auth-client:read", ResourceMetaResourceAuthClient.Scope(VerbRead))

	assertAdminTransactions := func(roleName string, expectedVerbs []string) {
		t.Helper()
		verbs := make([]string, 0)
		for _, transaction := range ManagedRoleToTransactions[roleName] {
			if transaction.Object.Resource.Kind == KindAuthClient {
				assert.Equal(t, TypeMetaResource, transaction.Object.Resource.Type)
				assert.Equal(t, WildCardSelectorString, transaction.Object.Selector.String())
				verbs = append(verbs, transaction.Verb.StringValue())
			}
		}
		assert.ElementsMatch(t, expectedVerbs, verbs)
	}
	assertAdminTransactions(SigNozAdminRoleName, []string{"read", "list", "create", "update", "delete"})
	for _, roleName := range []string{SigNozEditorRoleName, SigNozViewerRoleName, SigNozAnonymousRoleName} {
		assertAdminTransactions(roleName, nil)
	}
}
