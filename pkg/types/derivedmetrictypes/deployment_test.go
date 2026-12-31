package derivedmetrictypes

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestNextPushAt(t *testing.T) {
	now := time.Date(2026, 12, 21, 12, 0, 0, 0, time.UTC)

	testCases := []struct {
		name           string
		lastChange     time.Time
		firstChange    time.Time
		lastPush       time.Time
		expectedPushAt time.Time
	}{
		{
			name:           "OneChange_NoEarlierPush_TenSecondsLater",
			lastChange:     now,
			firstChange:    now,
			expectedPushAt: now.Add(10 * time.Second),
		},
		{
			name:           "StreamOfChanges_MinuteAfterFirstChange",
			lastChange:     now,
			firstChange:    now.Add(-55 * time.Second),
			expectedPushAt: now.Add(5 * time.Second),
		},
		{
			name:           "PushTwentySecondsAgo_MinuteAfterThatPush",
			lastChange:     now,
			firstChange:    now,
			lastPush:       now.Add(-20 * time.Second),
			expectedPushAt: now.Add(40 * time.Second),
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.expectedPushAt, NextPushAt(testCase.lastChange, testCase.firstChange, testCase.lastPush))
		})
	}
}
