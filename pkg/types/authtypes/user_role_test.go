package authtypes

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/jsonschema"
)

func TestPostableUserRole_JSONV2(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		roleID  string
		wantErr bool
	}{
		{
			name:   "ExactKeys_Bound",
			body:   `{"userId":"0b6d1a4e-5c1f-4d2a-9e3b-1f2a3b4c5d6e","roleId":"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d"}`,
			roleID: "6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d",
		},
		{
			name:    "DuplicateRoleID_Rejected",
			body:    `{"userId":"0b6d1a4e-5c1f-4d2a-9e3b-1f2a3b4c5d6e","roleId":"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d","roleId":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}`,
			wantErr: true,
		},
		{
			name:   "CaseVariantRoleID_ExactKeyWins",
			body:   `{"userId":"0b6d1a4e-5c1f-4d2a-9e3b-1f2a3b4c5d6e","roleId":"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d","ROLEID":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}`,
			roleID: "6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d",
		},
		{
			name:    "CaseVariantRoleIDAlone_RoleIDRequired",
			body:    `{"userId":"0b6d1a4e-5c1f-4d2a-9e3b-1f2a3b4c5d6e","ROLEID":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}`,
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := new(PostableUserRole)
			err := jsonschema.UnmarshalV2(strings.NewReader(testCase.body), postable)
			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.roleID, postable.RoleID.StringValue())
		})
	}
}

func TestPostableUser_JSONV2(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		roleIDs []string
		wantErr bool
	}{
		{
			name:    "ExactKey_Bound",
			body:    `{"email":"a@signoz.io","userRoles":[{"id":"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d"}]}`,
			roleIDs: []string{"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d"},
		},
		{
			name:    "CaseVariantUserRolesAlone_NotBound",
			body:    `{"email":"b@signoz.io","USERROLES":[{"id":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}]}`,
			roleIDs: []string{},
		},
		{
			name:    "CaseVariantRoleIDKeyAlone_NotBound",
			body:    `{"email":"c@signoz.io","userRoles":[{"ID":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}]}`,
			roleIDs: []string{"00000000-0000-0000-0000-000000000000"},
		},
		{
			name:    "DuplicateUserRoles_Rejected",
			body:    `{"email":"d@signoz.io","userRoles":[],"userRoles":[{"id":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}]}`,
			wantErr: true,
		},
		{
			name:    "DuplicateRoleIDKey_Rejected",
			body:    `{"email":"e@signoz.io","userRoles":[{"id":"6abc2d34-5e6f-4a7b-8c8d-9e0f1a2b3c4d","id":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}]}`,
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			postable := new(PostableUser)
			err := jsonschema.UnmarshalV2(strings.NewReader(testCase.body), postable)
			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			roleIDs := make([]string, 0, len(postable.UserRoles))
			for _, role := range postable.UserRoles {
				roleIDs = append(roleIDs, role.ID.StringValue())
			}
			assert.Equal(t, testCase.roleIDs, roleIDs)
		})
	}
}

func TestPostableUser_V1KeepsCaseInsensitiveLastWins(t *testing.T) {
	postable := new(PostableUser)
	require.NoError(t, json.Unmarshal([]byte(`{"email":"f@signoz.io","userRoles":[],"USERROLES":[{"id":"7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e"}]}`), postable))

	require.Len(t, postable.UserRoles, 1)
	assert.Equal(t, "7bcd3e45-6f7a-4b8c-9d9e-0f1a2b3c4d5e", postable.UserRoles[0].ID.StringValue())
}
