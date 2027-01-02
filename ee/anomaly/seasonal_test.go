package anomaly

import (
	"math"
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/stretchr/testify/assert"
)

func makeTS(values ...float64) *qbtypes.TimeSeries {
	pts := make([]*qbtypes.TimeSeriesValue, 0, len(values))
	for i, v := range values {
		pts = append(pts, &qbtypes.TimeSeriesValue{
			Timestamp: int64(i * 60000),
			Value:     v,
		})
	}
	return &qbtypes.TimeSeries{Values: pts}
}

func TestGetScoreFlatSeason(t *testing.T) {
	p := &BaseSeasonalProvider{}
	prev := makeTS(5)
	flat := makeTS(5, 5, 5)

	t.Run("flat season upward jump returns finite positive score", func(t *testing.T) {
		score := p.getScore(makeTS(60), prev, flat, flat, flat, flat, 60, 0)
		assert.False(t, math.IsInf(score, 0))
		assert.False(t, math.IsNaN(score))
		assert.Equal(t, math.MaxFloat64, score)
	})

	t.Run("flat season downward drop returns finite negative score", func(t *testing.T) {
		score := p.getScore(makeTS(0), prev, flat, flat, flat, flat, 0, 0)
		assert.False(t, math.IsInf(score, 0))
		assert.False(t, math.IsNaN(score))
		assert.Equal(t, -math.MaxFloat64, score)
	})

	t.Run("flat season unchanged value returns 0", func(t *testing.T) {
		score := p.getScore(makeTS(5), prev, flat, flat, flat, flat, 5, 0)
		assert.Equal(t, 0.0, score)
	})

	t.Run("single point season stays unscored", func(t *testing.T) {
		single := makeTS(5)
		score := p.getScore(makeTS(60), prev, single, single, single, single, 60, 0)
		assert.True(t, math.IsInf(score, 1))
	})

	t.Run("non-flat season preserves z-score", func(t *testing.T) {
		nonFlat := makeTS(4, 6) // avg=5, stddev=1
		score := p.getScore(makeTS(8), prev, nonFlat, nonFlat, nonFlat, nonFlat, 8, 0)
		assert.InDelta(t, 3.0, score, 1e-9)
	})
}
