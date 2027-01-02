package spantypes

import (
	"encoding/json"
	"strconv"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewGettableWaterfallTracePreservesNanosecondTimestamps(t *testing.T) {
	const start int64 = 1757500000000123456
	parent := NewWaterfallSpanFromMinimal("trace", MinimalSpan{
		SpanID:       "parent",
		StartTime:    time.Unix(0, start),
		DurationNano: 3_000_000,
	})
	child := NewWaterfallSpanFromStorable("trace", &StorableSpan{
		Span:      Span{SpanID: "child", ParentSpanID: "parent", DurationNano: 50_000},
		StartTime: time.Unix(0, start+720_000),
	})
	missing := NewMissingWaterfallSpan("missing", "trace", time.Unix(0, start+1), 1)
	assert.Equal(t, strconv.FormatInt(start+1, 10), missing.TimeUnixNano)

	trace := NewWaterfallTraceFromSpans([]*WaterfallSpan{parent, child})

	// The cache drops StartTime, so the exact times have to survive on their own.
	cached, err := trace.MarshalBinary()
	require.NoError(t, err)
	restored := new(WaterfallTrace)
	require.NoError(t, restored.UnmarshalBinary(cached))

	for name, source := range map[string]*WaterfallTrace{"fresh": trace, "cached": restored} {
		t.Run(name, func(t *testing.T) {
			spans := []*WaterfallSpan{source.SpanIDToSpanNodeMap["parent"], source.SpanIDToSpanNodeMap["child"]}
			encoded, err := json.Marshal(NewGettableWaterfallTrace(source, spans, nil, true))
			require.NoError(t, err)
			var payload struct {
				StartTimestampMillis   int64  `json:"startTimestampMillis"`
				StartTimestampUnixNano string `json:"startTimestampUnixNano"`
				EndTimestampUnixNano   string `json:"endTimestampUnixNano"`
				Spans                  []struct {
					TimeUnix     int64  `json:"time_unix"`
					TimeUnixNano string `json:"time_unix_nano"`
				} `json:"spans"`
			}
			require.NoError(t, json.Unmarshal(encoded, &payload))
			require.Len(t, payload.Spans, 2)
			for index, timestamp := range []int64{start, start + 720_000} {
				assert.Equal(t, strconv.FormatInt(timestamp, 10), payload.Spans[index].TimeUnixNano)
				assert.Equal(t, start/1_000_000, payload.Spans[index].TimeUnix)
			}
			assert.Equal(t, start/1_000_000, payload.StartTimestampMillis)
			assert.Equal(t, strconv.FormatInt(start, 10), payload.StartTimestampUnixNano)
			assert.Equal(t, strconv.FormatInt(start+3_000_000, 10), payload.EndTimestampUnixNano)
		})
	}
}

func TestWaterfallSpanOmitsUnsetNanosecondTimestamp(t *testing.T) {
	encoded, err := json.Marshal(&WaterfallSpan{})
	require.NoError(t, err)
	var payload map[string]json.RawMessage
	require.NoError(t, json.Unmarshal(encoded, &payload))
	assert.NotContains(t, payload, "time_unix_nano")
}
