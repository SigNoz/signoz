package ruletypes

import (
	"testing"

	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/stretchr/testify/assert"
)

// Labels the engine writes must stay out of the label list in notifications.
func TestEngineLabelsAreInternalToNotifications(t *testing.T) {
	engineLabels := []string{TestAlertLabel}
	for name := range reservedLabelNames {
		engineLabels = append(engineLabels, name)
	}

	for _, name := range engineLabels {
		assert.True(t, alertmanagertypes.IsInternalLabel(name), name)
	}
}
