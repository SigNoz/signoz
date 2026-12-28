package telemetrytypes

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestFieldsResources(t *testing.T) {
	testCases := []struct {
		name      string
		query     string
		wantKinds []coretypes.Kind
		wantErr   bool
	}{
		{
			name:      "Logs_LogsField",
			query:     "signal=logs",
			wantKinds: []coretypes.Kind{coretypes.KindLogsField},
		},
		{
			name:      "LogsSourceAudit_AuditLogsField",
			query:     "signal=logs&source=audit",
			wantKinds: []coretypes.Kind{coretypes.KindAuditLogsField},
		},
		{
			name:      "Traces_TracesField",
			query:     "signal=traces&name=http.route",
			wantKinds: []coretypes.Kind{coretypes.KindTracesField},
		},
		{
			name:      "Metrics_MetricsField",
			query:     "signal=metrics",
			wantKinds: []coretypes.Kind{coretypes.KindMetricsField},
		},
		{
			name:      "MetricsSourceMeter_MeterMetricsField",
			query:     "signal=metrics&source=meter",
			wantKinds: []coretypes.Kind{coretypes.KindMeterMetricsField},
		},
		{
			name:      "TracesSourceAudit_SourceIgnored",
			query:     "signal=traces&source=audit",
			wantKinds: []coretypes.Kind{coretypes.KindTracesField},
		},
		{
			name:      "LogsSourceMeter_SourceIgnored",
			query:     "signal=logs&source=meter",
			wantKinds: []coretypes.Kind{coretypes.KindLogsField},
		},
		{
			name:      "NoSignal_LogsTracesMetricsFields",
			query:     "name=service.name",
			wantKinds: []coretypes.Kind{coretypes.KindLogsField, coretypes.KindTracesField, coretypes.KindMetricsField},
		},
		{
			name:      "NoSignalSourceAudit_SourceIgnored",
			query:     "source=audit",
			wantKinds: []coretypes.Kind{coretypes.KindLogsField, coretypes.KindTracesField, coretypes.KindMetricsField},
		},
		{
			name:      "LogsSourceAuditUpperCase_AuditLogsField",
			query:     "signal=logs&source=AUDIT",
			wantKinds: []coretypes.Kind{coretypes.KindAuditLogsField},
		},
		{
			name:      "LogsSourceAuditPadded_AuditLogsField",
			query:     "signal=logs&source=%20audit%20",
			wantKinds: []coretypes.Kind{coretypes.KindAuditLogsField},
		},
		{
			name:      "MetricsUpperCaseSourceMeterMixedCase_MeterMetricsField",
			query:     "signal=METRICS&source=Meter",
			wantKinds: []coretypes.Kind{coretypes.KindMeterMetricsField},
		},
		{
			name:      "BlankSignal_LogsTracesMetricsFields",
			query:     "signal=%20",
			wantKinds: []coretypes.Kind{coretypes.KindLogsField, coretypes.KindTracesField, coretypes.KindMetricsField},
		},
		{
			name:    "UnknownSignal_Errors",
			query:   "signal=profiles",
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodGet, "/api/v1/fields/values?"+testCase.query, nil)

			resources, err := FieldsResources(coretypes.ExtractorContext{Request: request})

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			kinds := make([]coretypes.Kind, 0, len(resources))
			for _, resource := range resources {
				kinds = append(kinds, resource.Resource.Kind())
			}
			assert.Equal(t, testCase.wantKinds, kinds)
		})
	}
}
