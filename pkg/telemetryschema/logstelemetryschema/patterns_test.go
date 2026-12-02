package logstelemetryschema

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestLogIDBound(t *testing.T) {
	testCases := []struct {
		name  string
		at    time.Time
		upper bool
		want  string
	}{
		{name: "Epoch_Lower", at: time.Unix(0, logIDEpochNs), want: "000000000000000000000000000"},
		{name: "KnownTime_Lower", at: time.Unix(1796243100, 0), want: "0me43EgHcj29ouQWFALyhXd73fk"},
		{name: "KnownTime_Upper", at: time.Unix(1796243100, 0), upper: true, want: "0me43EgHcj3orMifjTlWd8l2gyl"},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, LogIDBound(testCase.at, testCase.upper))
		})
	}
}

func TestLogIDBound_SortsByTime(t *testing.T) {
	base := time.Unix(1796243100, 0)
	assert.Less(t, LogIDBound(base, true), LogIDBound(base.Add(time.Nanosecond), false))
	assert.Less(t, LogIDBound(base, false), LogIDBound(base, true))
}
