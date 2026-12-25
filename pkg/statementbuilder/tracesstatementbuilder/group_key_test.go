package tracesstatementbuilder

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestGroupByHash(t *testing.T) {
	testCases := []struct {
		name     string
		keys     []groupKey
		expected []string
	}{
		{
			name:     "NoKeys_NoExpression",
			keys:     nil,
			expected: nil,
		},
		{
			name:     "OneKey_HashesTuple",
			keys:     []groupKey{newGroupKey(0, "name", "name")},
			expected: []string{"cityHash64(tuple(toString(name)))"},
		},
		{
			name: "TwoKeys_HashesOneTuple",
			keys: []groupKey{
				newGroupKey(0, "http.method", "http_method"),
				newGroupKey(1, "service.name", "resource_string_service$$name"),
			},
			expected: []string{"cityHash64(tuple(toString(http_method), toString(resource_string_service$$$$name)))"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.expected, groupByHash(testCase.keys))
		})
	}
}
