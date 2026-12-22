package telemetrystorehook

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestSettingsFor_TwoLevelGroupByForQuantiles(t *testing.T) {
	hook := &provider{}

	assert.Equal(t, 1, hook.settingsFor(t.Context(), "SELECT quantile(0.99)(duration_nano) FROM spans GROUP BY name")["group_by_two_level_threshold"])
	assert.NotContains(t, hook.settingsFor(t.Context(), "SELECT count() FROM spans GROUP BY name"), "group_by_two_level_threshold")
}
