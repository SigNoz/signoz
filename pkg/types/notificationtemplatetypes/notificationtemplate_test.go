package notificationtemplatetypes

import (
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewNotificationTemplate(t *testing.T) {
	testCases := []struct {
		name     string
		postable PostableNotificationTemplate
		errCode  errors.Code
	}{
		{
			name:     "ValidCustom_TrimsName",
			postable: PostableNotificationTemplate{Name: " On-call ", Body: "$rule.name fired", AlertType: ruletypes.AlertTypeLogs, IsDefault: true},
		},
		{
			name:     "BlankName_Rejected",
			postable: PostableNotificationTemplate{Name: "  ", Body: "$rule.name fired", AlertType: ruletypes.AlertTypeLogs},
			errCode:  ErrCodeNotificationTemplateInvalidInput,
		},
		{
			name:     "BlankBody_Rejected",
			postable: PostableNotificationTemplate{Name: "On-call", Body: " \n", AlertType: ruletypes.AlertTypeLogs},
			errCode:  ErrCodeNotificationTemplateInvalidInput,
		},
		{
			name:     "UnknownAlertType_Rejected",
			postable: PostableNotificationTemplate{Name: "On-call", Body: "$rule.name fired", AlertType: "PROMQL_ALERT"},
			errCode:  ErrCodeNotificationTemplateInvalidInput,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			template, err := NewNotificationTemplate(valuer.GenerateUUID(), &testCase.postable, "user@signoz.io", time.Now())
			if testCase.errCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.errCode))
				return
			}

			require.NoError(t, err)
			assert.Equal(t, "On-call", template.Name)
			assert.Equal(t, TemplateTypeCustom, template.Type)
			assert.True(t, template.IsDefault)
			assert.Equal(t, "user@signoz.io", template.CreatedBy)
		})
	}
}

func TestNotificationTemplateUpdate(t *testing.T) {
	managed := func(isDefault bool) *NotificationTemplate {
		template := NewManagedNotificationTemplates(valuer.GenerateUUID(), time.Now())[1]
		template.IsDefault = isDefault
		return template
	}
	custom := func(isDefault bool) *NotificationTemplate {
		template, err := NewNotificationTemplate(valuer.GenerateUUID(), &PostableNotificationTemplate{Name: "On-call", Body: "old", AlertType: ruletypes.AlertTypeLogs, IsDefault: isDefault}, "user@signoz.io", time.Now())
		require.NoError(t, err)
		return template
	}
	sameAs := func(template *NotificationTemplate, isDefault bool) *UpdatableNotificationTemplate {
		return &UpdatableNotificationTemplate{Name: template.Name, Description: template.Description, Body: template.Body, IsDefault: isDefault}
	}

	testCases := []struct {
		name         string
		template     *NotificationTemplate
		updatable    func(*NotificationTemplate) *UpdatableNotificationTemplate
		keepsContent bool
		errCode      errors.Code
	}{
		{
			name:     "Custom_ChangesBody",
			template: custom(false),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return &UpdatableNotificationTemplate{Name: "On-call", Body: "new"}
			},
		},
		{
			name:     "Custom_BecomesDefault",
			template: custom(false),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return sameAs(template, true)
			},
		},
		{
			name:     "Default_UnsetRejected",
			template: custom(true),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return sameAs(template, false)
			},
			errCode: ErrCodeNotificationTemplateInvalidInput,
		},
		{
			name:     "Managed_BecomesDefault",
			template: managed(false),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return sameAs(template, true)
			},
		},
		{
			name:     "Managed_OnlyIsDefaultChanges_ContentIgnored",
			template: managed(false),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return &UpdatableNotificationTemplate{Name: "Renamed", Body: "new", IsDefault: true}
			},
			keepsContent: true,
		},
		{
			name:     "Managed_DefaultUnsetRejected",
			template: managed(true),
			updatable: func(template *NotificationTemplate) *UpdatableNotificationTemplate {
				return &UpdatableNotificationTemplate{}
			},
			errCode: ErrCodeNotificationTemplateInvalidInput,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			originalName, originalBody := testCase.template.Name, testCase.template.Body
			updatable := testCase.updatable(testCase.template)
			err := testCase.template.Update(updatable, "editor@signoz.io", time.Now())
			if testCase.errCode != (errors.Code{}) {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.errCode))
				return
			}

			require.NoError(t, err)
			if testCase.keepsContent {
				assert.Equal(t, originalName, testCase.template.Name)
				assert.Equal(t, originalBody, testCase.template.Body)
			} else {
				assert.Equal(t, updatable.Body, testCase.template.Body)
			}
			assert.Equal(t, updatable.IsDefault, testCase.template.IsDefault)
			assert.Equal(t, "editor@signoz.io", testCase.template.UpdatedBy)
		})
	}
}

func TestErrIfManaged(t *testing.T) {
	managed := NewManagedNotificationTemplates(valuer.GenerateUUID(), time.Now())[0]
	assert.True(t, errors.Asc(managed.ErrIfManaged(), ErrCodeNotificationTemplateReadOnly))

	custom, err := NewNotificationTemplate(valuer.GenerateUUID(), &PostableNotificationTemplate{Name: "On-call", Body: "body", AlertType: ruletypes.AlertTypeMetric}, "", time.Now())
	require.NoError(t, err)
	assert.NoError(t, custom.ErrIfManaged())
}

func TestManagedTemplates(t *testing.T) {
	shippedDefaults := make(map[ruletypes.AlertType]int)
	for _, template := range NewManagedNotificationTemplates(valuer.GenerateUUID(), time.Now()) {
		assert.NoError(t, template.Validate(), template.Name)
		if template.IsDefault {
			shippedDefaults[template.AlertType]++
			assert.Equal(t, template.Name, ManagedDefaultName(template.AlertType))
		}
	}

	for _, alertType := range SupportedAlertTypes() {
		assert.Equal(t, 1, shippedDefaults[alertType], alertType)
	}
}
