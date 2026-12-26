package logpipelinetypes

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTimeParserSpec(t *testing.T) {
	testCases := []struct {
		name   string
		spec   string
		errMsg string
	}{
		{name: "ValidEpoch", spec: `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "epoch", "layout": "ms"}`},
		{name: "ValidStrptime", spec: `{"parseFrom": {"name": "time", "fieldContext": "attribute"}, "layoutType": "strptime", "layout": "%Y-%m-%dT%H:%M:%S%z"}`},
		{name: "InvalidEpochLayout", spec: `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "epoch", "layout": "minutes"}`, errMsg: "layout: must be one of s, ms, us, ns, s.ms, s.us, s.ns"},
		{name: "InvalidLayoutType", spec: `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "gotime", "layout": "2006"}`, errMsg: "layoutType: must be epoch or strptime"},
		{name: "InvalidStrptimeLayout", spec: `{"parseFrom": {"name": "ts", "fieldContext": "attribute"}, "layoutType": "strptime", "layout": "%Q"}`, errMsg: "layout: couldn't generate regex for ctime format: [unsupported ctimefmt directive: %Q]"},
		{name: "MissingParseFrom", spec: `{"layoutType": "epoch", "layout": "s"}`, errMsg: "parseFrom.name: is required"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := operatorTimeParser{}.newSpec()
			require.NoError(t, json.Unmarshal([]byte(testCase.spec), spec))

			err := spec.Validate()
			if testCase.errMsg == "" {
				assert.NoError(t, err)
				return
			}
			assert.EqualError(t, err, testCase.errMsg)
		})
	}
}
