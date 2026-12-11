package ruletypes

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestTableRuleThresholdsEvalScalar(t *testing.T) {
	serviceColumn := &qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service"}, Type: qbtypes.ColumnTypeGroup}
	errorsColumn := &qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "errors"}, Type: qbtypes.ColumnTypeAggregation}
	target := func(value float64) *float64 { return &value }

	testCases := []struct {
		name                   string
		thresholds             TableRuleThresholds
		table                  *qbtypes.ScalarData
		column                 string
		evalData               EvalData
		expectedError          string
		expectedValues         []float64
		expectedServiceLabels  []string
		expectedTemplateLabels []map[string]string
		expectedRecovering     []bool
	}{
		{
			name:       "AnyRow_FiresOncePerBreachingRow_SkipsNAAndParsesStrings",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}, {"web", 80.0}, {"db", "n/a"}, {"cache", "150"}},
			},
			column:                "errors",
			expectedValues:        []float64{120, 150},
			expectedServiceLabels: []string{"api", "cache"},
			expectedRecovering:    []bool{false, false},
		},
		{
			name:       "AnyRow_RowsWithTheSameLabelsCollapseToTheFirst",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}, {"api", 300.0}},
			},
			column:                "errors",
			expectedValues:        []float64{120},
			expectedServiceLabels: []string{"api"},
			expectedRecovering:    []bool{false},
		},
		{
			name:       "AllRows_FiresWithTheLowestRowWhenEveryRowIsAbove",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(50), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAll}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}, {"web", 80.0}, {"cache", 150.0}},
			},
			column:                 "errors",
			expectedValues:         []float64{80},
			expectedServiceLabels:  []string{""},
			expectedTemplateLabels: []map[string]string{{"service": "web"}},
			expectedRecovering:     []bool{false},
		},
		{
			name:       "AllRows_HoldsWhileOneRowIsBelow",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAll}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}, {"web", 80.0}},
			},
			column: "errors",
		},
		{
			name:       "AllRows_RecoversWhileActiveAndEveryRowIsAboveTheRecoveryTarget",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(200), RecoveryTarget: target(50), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAll}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}, {"web", 80.0}},
			},
			column:                 "errors",
			evalData:               EvalData{ActiveAlerts: map[uint64]struct{}{PrepareSampleLabelsForRule(nil, "critical").Hash(): {}}},
			expectedValues:         []float64{80},
			expectedServiceLabels:  []string{""},
			expectedTemplateLabels: []map[string]string{{"service": "web"}},
			expectedRecovering:     []bool{true},
		},
		{
			name:       "GroupKeyAsValue_ParsesTheStringCell",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(400), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{
					{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "status"}, Type: qbtypes.ColumnTypeGroup},
					errorsColumn,
				},
				Data: [][]any{{"200", 5.0}, {"500", 7.0}},
			},
			column:                "status",
			expectedValues:        []float64{500},
			expectedServiceLabels: []string{""},
			expectedRecovering:    []bool{false},
		},
		{
			name:       "ColumnMissing_IsAnError",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0}},
			},
			column:        "latency",
			expectedError: `column "latency" is not in the result`,
		},
		{
			name:       "ColumnTwice_IsAnError",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn, errorsColumn},
				Data:    [][]any{{"api", 120.0, 130.0}},
			},
			column:        "errors",
			expectedError: `column "errors" appears twice in the result`,
		},
		{
			name:       "NonNumericCell_IsAnError",
			thresholds: TableRuleThresholds{{ValueRuleThreshold: ValueRuleThreshold{Name: "critical", TargetValue: target(100), CompareOperator: ValueIsAboveLiteral}, Rows: RowMatchAny}},
			table: &qbtypes.ScalarData{
				Columns: []*qbtypes.ColumnDescriptor{serviceColumn, errorsColumn},
				Data:    [][]any{{"api", "many"}},
			},
			column:        "errors",
			expectedError: `column "errors": cell "many" is not a number`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			samples, err := testCase.thresholds.EvalScalar(testCase.table, testCase.column, "", testCase.evalData)
			if testCase.expectedError != "" {
				require.EqualError(t, err, testCase.expectedError)
				return
			}
			require.NoError(t, err)
			require.Len(t, samples, len(testCase.expectedValues))
			for i, smpl := range samples {
				assert.Equal(t, testCase.expectedValues[i], smpl.V)
				assert.Equal(t, testCase.expectedServiceLabels[i], smpl.Metric.Map()["service"])
				assert.Equal(t, "critical", smpl.Metric.Map()[LabelThresholdName])
				assert.Equal(t, testCase.expectedRecovering[i], smpl.IsRecovering)
				if testCase.expectedTemplateLabels != nil {
					assert.Equal(t, testCase.expectedTemplateLabels[i], smpl.TemplateLabels.Map())
				}
			}
		})
	}
}

func TestValueRuleThresholdsEvalScalar(t *testing.T) {
	cpuColumn := &qbtypes.ColumnDescriptor{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "__result_0"}, Type: qbtypes.ColumnTypeAggregation}
	target := func(value float64) *float64 { return &value }

	testCases := []struct {
		name           string
		thresholds     ValueRuleThresholds
		table          *qbtypes.ScalarData
		expectedError  string
		expectedValues []float64
	}{
		{
			name:           "OneCell_FiresOnTheMatchingThresholds",
			thresholds:     ValueRuleThresholds{{Name: "warning", TargetValue: target(0.7), CompareOperator: ValueIsAboveLiteral}, {Name: "critical", TargetValue: target(0.9), CompareOperator: ValueIsAboveLiteral}},
			table:          &qbtypes.ScalarData{Columns: []*qbtypes.ColumnDescriptor{cpuColumn}, Data: [][]any{{0.8}}},
			expectedValues: []float64{0.8},
		},
		{
			name:       "NACell_ProducesNoSample",
			thresholds: ValueRuleThresholds{{Name: "critical", TargetValue: target(0.9), CompareOperator: ValueIsAboveLiteral}},
			table:      &qbtypes.ScalarData{Columns: []*qbtypes.ColumnDescriptor{cpuColumn}, Data: [][]any{{"n/a"}}},
		},
		{
			name:          "TwoColumns_IsAnError",
			thresholds:    ValueRuleThresholds{{Name: "critical", TargetValue: target(0.9), CompareOperator: ValueIsAboveLiteral}},
			table:         &qbtypes.ScalarData{Columns: []*qbtypes.ColumnDescriptor{cpuColumn, cpuColumn}, Data: [][]any{{0.8, 0.9}}},
			expectedError: "a value rule compares one cell; the result has 2 columns and 1 rows",
		},
		{
			name:          "TwoRows_IsAnError",
			thresholds:    ValueRuleThresholds{{Name: "critical", TargetValue: target(0.9), CompareOperator: ValueIsAboveLiteral}},
			table:         &qbtypes.ScalarData{Columns: []*qbtypes.ColumnDescriptor{cpuColumn}, Data: [][]any{{0.8}, {0.9}}},
			expectedError: "a value rule compares one cell; the result has 1 columns and 2 rows",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			samples, err := testCase.thresholds.EvalScalar(testCase.table, "", "", EvalData{})
			if testCase.expectedError != "" {
				require.EqualError(t, err, testCase.expectedError)
				return
			}
			require.NoError(t, err)
			require.Len(t, samples, len(testCase.expectedValues))
			for i, smpl := range samples {
				assert.Equal(t, testCase.expectedValues[i], smpl.V)
				assert.Equal(t, "warning", smpl.Metric.Map()[LabelThresholdName])
				assert.Empty(t, smpl.Metric.Map()["service"])
			}
		})
	}
}
