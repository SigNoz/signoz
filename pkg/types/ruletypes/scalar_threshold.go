package ruletypes

import (
	"fmt"
	"math"
	"reflect"
	"slices"
	"sort"
	"strconv"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type RowMatch struct {
	valuer.String
}

var (
	RowMatchAny = RowMatch{valuer.NewString("any")}
	RowMatchAll = RowMatch{valuer.NewString("all")}
)

// Enum implements jsonschema.Enum; returns the acceptable values for RowMatch.
func (RowMatch) Enum() []any {
	return []any{
		RowMatchAny,
		RowMatchAll,
	}
}

func (m RowMatch) Validate() error {
	switch m {
	case RowMatchAny, RowMatchAll:
		return nil
	default:
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.thresholds.spec.rows: unsupported value %q; must be one of any, all", m.StringValue())
	}
}

// ValueRuleThreshold compares one value; a table threshold embeds it to compare one per row.
type ValueRuleThreshold struct {
	Name            string          `json:"name" required:"true" description:"The threshold name, conventionally critical, error, warning or info. Alerts carry it as the threshold.name label and, lowercased, as the severity label; templates can read it as $threshold.name."`
	TargetValue     *float64        `json:"target" required:"true" format:"double" description:"The value the row is compared against, in targetUnit."`
	TargetUnit      string          `json:"targetUnit" description:"The unit of target and recoveryTarget, such as percent or ms. Converted to the query unit before comparison when the two differ; empty means the query unit."`
	RecoveryTarget  *float64        `json:"recoveryTarget" format:"double" description:"The value at which a firing alert resolves, in targetUnit. Keeps an alert firing between target and recoveryTarget to avoid flapping; null resolves at target."`
	CompareOperator CompareOperator `json:"op" required:"true" description:"How the value is compared with target. Accepted as above, below, equal, not_equal, above_or_equal, below_or_equal or outside_bounds, their symbols, or the legacy codes as strings, '1' to '7'."`
	Channels        []string        `json:"channels" description:"The displayName of each notification channel alerts crossing this threshold are sent to. Ignored when notificationSettings.usePolicy is true."`
}

type TableRuleThreshold struct {
	ValueRuleThreshold
	Rows RowMatch `json:"rows" required:"true" description:"Which rows must satisfy op: any fires one alert per breaching row, labelled with its group columns; all fires one alert once every row breaches and resolves once any row recovers."`
}

type TableRuleThresholds []TableRuleThreshold

type ValueRuleThresholds []ValueRuleThreshold

func (r TableRuleThresholds) Eval(*qbtypes.TimeSeries, string, EvalData) (Vector, error) {
	return nil, errors.NewInternalf(errors.CodeInternal, "table thresholds evaluate rows, not series")
}

func (r TableRuleThresholds) EvalScalar(table *qbtypes.ScalarData, column string, unit string, evalData EvalData) (Vector, error) {
	rows, err := readRows(table, column)
	if err != nil {
		return nil, err
	}

	thresholds := []TableRuleThreshold(r)
	sort.Slice(thresholds, func(i, j int) bool {
		return thresholds[i].sortsBefore(thresholds[j].ValueRuleThreshold)
	})

	var resultVector Vector
	for _, threshold := range thresholds {
		if threshold.Rows == RowMatchAll {
			if smpl, ok := threshold.compareRows(rows, unit, evalData); ok {
				resultVector = append(resultVector, smpl)
			}
			continue
		}
		// a group-by key picked as the value leaves rows that share their
		// labels; the first to produce a sample is the alert
		sampled := make(map[uint64]struct{}, len(rows))
		for _, row := range rows {
			labels := PrepareSampleLabelsForRule(row.labels, threshold.Name)
			if _, done := sampled[labels.Hash()]; done {
				continue
			}
			if smpl, ok := threshold.compareValue(labels, row.value, unit, evalData); ok {
				sampled[labels.Hash()] = struct{}{}
				resultVector = append(resultVector, smpl)
			}
		}
	}
	return resultVector, nil
}

func (r TableRuleThresholds) GetRuleReceivers() []RuleReceivers {
	return r.toValueThresholds().GetRuleReceivers()
}

func (r TableRuleThresholds) Validate() error {
	var errs []error
	if err := r.toValueThresholds().Validate(); err != nil {
		errs = append(errs, err)
	}
	for _, threshold := range r {
		if err := threshold.Rows.Validate(); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

// toValueThresholds drops rows, which receivers and the shared checks do not read.
func (r TableRuleThresholds) toValueThresholds() ValueRuleThresholds {
	thresholds := make(ValueRuleThresholds, 0, len(r))
	for _, threshold := range r {
		thresholds = append(thresholds, threshold.ValueRuleThreshold)
	}
	return thresholds
}

func (r ValueRuleThresholds) Eval(*qbtypes.TimeSeries, string, EvalData) (Vector, error) {
	return nil, errors.NewInternalf(errors.CodeInternal, "value thresholds evaluate a cell, not series")
}

func (r ValueRuleThresholds) EvalScalar(table *qbtypes.ScalarData, _ string, unit string, evalData EvalData) (Vector, error) {
	if len(table.Columns) != 1 || len(table.Data) != 1 {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "a value rule compares one cell; the result has %d columns and %d rows", len(table.Columns), len(table.Data))
	}
	rows, err := readRows(table, table.Columns[0].Name)
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, nil
	}

	thresholds := []ValueRuleThreshold(r)
	sort.Slice(thresholds, func(i, j int) bool {
		return thresholds[i].sortsBefore(thresholds[j])
	})

	var resultVector Vector
	for _, threshold := range thresholds {
		if smpl, ok := threshold.compareValue(PrepareSampleLabelsForRule(nil, threshold.Name), rows[0].value, unit, evalData); ok {
			resultVector = append(resultVector, smpl)
		}
	}
	return resultVector, nil
}

func (r ValueRuleThresholds) GetRuleReceivers() []RuleReceivers {
	thresholds := []ValueRuleThreshold(r)
	sort.Slice(thresholds, func(i, j int) bool {
		return thresholds[i].sortsBefore(thresholds[j])
	})
	receivers := make([]RuleReceivers, 0, len(thresholds))
	for _, threshold := range thresholds {
		receivers = append(receivers, RuleReceivers{Name: threshold.Name, Channels: threshold.Channels})
	}
	return receivers
}

func (r ValueRuleThresholds) Validate() error {
	if len(r) == 0 {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.thresholds.spec: must have at least one threshold")
	}
	var errs []error
	names := make([]string, 0, len(r))
	for _, threshold := range r {
		if err := threshold.Validate(); err != nil {
			errs = append(errs, err)
		}
		names = append(names, threshold.Name)
	}
	if err := validateUniqueThresholdNames(names); err != nil {
		errs = append(errs, err)
	}
	return errors.Join(errs...)
}

func (s ValueRuleThreshold) Validate() error {
	var errs []error
	if s.Name == "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "threshold name cannot be empty"))
	}
	if s.TargetValue == nil {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "target value cannot be nil"))
	}
	if err := s.CompareOperator.Validate(); err != nil {
		errs = append(errs, err)
	}
	if err := validateRecoveryTarget(s.CompareOperator, s.TargetValue, s.RecoveryTarget); err != nil {
		errs = append(errs, err)
	}
	return errors.Join(errs...)
}

// scalarRow is one row of the result table: the cell under the value column
// and the group cells as labels.
type scalarRow struct {
	labels []*qbtypes.Label
	value  float64
}

func (s ValueRuleThreshold) target(ruleUnit string) float64 {
	return convertToRuleUnit(*s.TargetValue, s.TargetUnit, ruleUnit)
}

func (s ValueRuleThreshold) recoveryTarget(ruleUnit string) float64 {
	return convertToRuleUnit(*s.RecoveryTarget, s.TargetUnit, ruleUnit)
}

func (s ValueRuleThreshold) sortsBefore(other ValueRuleThreshold) bool {
	// for sorting we dont need rule unit
	return sortsBefore(s.CompareOperator, s.target(s.TargetUnit), other.target(other.TargetUnit))
}

// compareValue samples a value that satisfies op, or any value when
// evalData.SendUnmatched, or a recovering one while its alert is active.
func (s ValueRuleThreshold) compareValue(labels Labels, value float64, ruleUnit string, evalData EvalData) (Sample, bool) {
	op := s.CompareOperator.Normalize()
	switch {
	case matchesCompareOp(op, value, s.target(ruleUnit)), evalData.SendUnmatched:
		return s.newSample(labels, value), true
	case s.RecoveryTarget != nil && evalData.HasActiveAlert(labels.Hash()) && matchesCompareOp(op, value, s.recoveryTarget(ruleUnit)):
		smpl := s.newSample(labels, value)
		smpl.IsRecovering = true
		return smpl, true
	}
	return Sample{}, false
}

func (s ValueRuleThreshold) newSample(labels Labels, value float64) Sample {
	return Sample{
		Point:           Point{V: value},
		Metric:          labels,
		Target:          *s.TargetValue,
		RecoveryTarget:  s.RecoveryTarget,
		TargetUnit:      s.TargetUnit,
		CompareOperator: s.CompareOperator,
	}
}

// compareRows is compareValue over every row at once, sampling the row
// closest to the target for templates to name.
func (t TableRuleThreshold) compareRows(rows []scalarRow, ruleUnit string, evalData EvalData) (Sample, bool) {
	if len(rows) == 0 {
		return Sample{}, false
	}
	op := t.CompareOperator.Normalize()
	closest := closestRow(rows, op)
	labels := PrepareSampleLabelsForRule(nil, t.Name)

	var smpl Sample
	switch {
	case allRowsMatch(rows, op, t.target(ruleUnit)), evalData.SendUnmatched:
		smpl = t.newSample(labels, closest.value)
	case t.RecoveryTarget != nil && evalData.HasActiveAlert(labels.Hash()) && allRowsMatch(rows, op, t.recoveryTarget(ruleUnit)):
		smpl = t.newSample(labels, closest.value)
		smpl.IsRecovering = true
	default:
		return Sample{}, false
	}
	smpl.TemplateLabels = newLabels(closest.labels)
	return smpl, true
}

// closestRow is the least breaching row: the lowest for above, the highest for
// below, the nearest to zero for outside_bounds and the first otherwise.
func closestRow(rows []scalarRow, op CompareOperator) scalarRow {
	closest := rows[0]
	for _, row := range rows[1:] {
		switch op {
		case ValueIsAbove, ValueAboveOrEq:
			if row.value < closest.value {
				closest = row
			}
		case ValueIsBelow, ValueBelowOrEq:
			if row.value > closest.value {
				closest = row
			}
		case ValueOutsideBounds:
			if math.Abs(row.value) < math.Abs(closest.value) {
				closest = row
			}
		}
	}
	return closest
}

func allRowsMatch(rows []scalarRow, op CompareOperator, target float64) bool {
	for _, row := range rows {
		if !matchesCompareOp(op, row.value, target) {
			return false
		}
	}
	return true
}

// readRows skips a row whose value is missing and keeps the first of rows
// with the same group cells, as the dashboard table does.
func readRows(table *qbtypes.ScalarData, column string) ([]scalarRow, error) {
	valueIndex, err := table.FindColumnIndex(column)
	if err != nil {
		return nil, err
	}

	rows := make([]scalarRow, 0, len(table.Data))
	seen := make(map[string]struct{}, len(table.Data))
	for _, cells := range table.Data {
		if valueIndex >= len(cells) || cells[valueIndex] == qbtypes.MissingCell {
			continue
		}
		value, err := parseCell(cells[valueIndex])
		if err != nil {
			return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "column %q: %s", column, err.Error())
		}
		labels := table.ExtractRowLabels(cells)
		key := qbtypes.GetUniqueSeriesKey(labels)
		if _, duplicate := seen[key]; duplicate {
			continue
		}
		seen[key] = struct{}{}
		// a group-by key picked as the value is not also a label
		labels = slices.DeleteFunc(labels, func(label *qbtypes.Label) bool { return label.Key.Name == column })
		rows = append(rows, scalarRow{labels: labels, value: value})
	}
	return rows, nil
}

// parseCell reads a numeric cell, or the string cell of a group-by key, as a float.
func parseCell(cell any) (float64, error) {
	value := reflect.ValueOf(cell)
	switch value.Kind() {
	case reflect.Float32, reflect.Float64:
		return value.Float(), nil
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return float64(value.Int()), nil
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return float64(value.Uint()), nil
	case reflect.String:
		parsed, err := strconv.ParseFloat(value.String(), 64)
		if err != nil {
			return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "cell %q is not a number", value.String())
		}
		return parsed, nil
	default:
		return 0, errors.NewInvalidInputf(errors.CodeInvalidInput, "cell %v is not a number", cell)
	}
}

func newLabels(labels []*qbtypes.Label) Labels {
	lb := NewBuilder()
	for _, label := range labels {
		lb.Set(label.Key.Name, fmt.Sprint(label.Value))
	}
	return lb.Labels()
}
