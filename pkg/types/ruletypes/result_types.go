package ruletypes

import (
	"encoding/json"
	"fmt"
	"strconv"
)

// common result format of query

type Vector []Sample

type Sample struct {
	Point

	Metric Labels

	IsMissing bool

	// IsRecovering is true if the sample is part of a recovering alert.
	IsRecovering bool

	Target         float64
	RecoveryTarget *float64

	TargetUnit string

	// CompareOperator and MatchType carry the threshold evaluation context
	CompareOperator CompareOperator
	MatchType       MatchType

	// TemplateLabels are read by templates as $labels without being part of
	// the alert's identity, such as the row a rows: all threshold reports.
	TemplateLabels Labels
}

func (s Sample) String() string {
	return fmt.Sprintf("%s => %s", s.Metric, s.Point)
}

func (s Sample) MarshalJSON() ([]byte, error) {
	v := struct {
		M Labels `json:"metric"`
		V Point  `json:"value"`
	}{
		M: s.Metric,
		V: s.Point,
	}
	return json.Marshal(v)
}

type Point struct {
	T  int64
	V  float64
	Vs []float64
}

func (p Point) String() string {
	v := strconv.FormatFloat(p.V, 'f', -1, 64)
	return fmt.Sprintf("%v @[%v]", v, p.T)
}

// MarshalJSON implements json.Marshaler.
func (p Point) MarshalJSON() ([]byte, error) {
	v := strconv.FormatFloat(p.V, 'f', -1, 64)
	return json.Marshal([...]any{float64(p.T) / 1000, v})
}
