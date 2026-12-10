package changestypes

import (
	"encoding/json"
	"regexp"
	"testing"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewDeploymentIDStableAndShort(t *testing.T) {
	id := NewDeploymentID("checkout", "prod", "1.42.0")
	assert.Equal(t, id, NewDeploymentID("checkout", "prod", "1.42.0"))
	assert.NotEqual(t, id, NewDeploymentID("checkout", "prod", "1.42.1"))
	assert.Regexp(t, regexp.MustCompile(`^dep_[0-9a-f]{8}$`), id)
}

func TestNewDeploymentSpecFromRow(t *testing.T) {
	testCases := []struct {
		name             string
		row              DeploymentRow
		wantStatus       string
		wantEventName    string
		wantDeploymentID string
		wantResources    map[string]string
	}{
		{
			name: "ServiceFamilyStripsChosenKeys",
			row: DeploymentRow{
				Signal:           telemetrytypes.SignalTraces,
				Service:          "checkout",
				Environment:      "prod",
				Version:          "1.42.0",
				ServiceAttribute: "service.name",
				VersionAttribute: "service.version",
				Labels:           `{"service.name":"checkout","service.version":"1.42.0","deployment.environment.name":"prod","deployment.environment":"prod","k8s.namespace.name":"shop"}`,
			},
			wantEventName: "",
			wantResources: map[string]string{"k8s.namespace.name": "shop"},
		},
		{
			name: "ECSFamilyStripsChosenKeys",
			row: DeploymentRow{
				Signal:           telemetrytypes.SignalLogs,
				Service:          "task-family",
				Environment:      "prod",
				Version:          "rev-7",
				ServiceAttribute: "aws.ecs.task.family",
				VersionAttribute: "aws.ecs.task.revision",
				Labels:           `{"service.name":"fallback","aws.ecs.task.family":"task-family","aws.ecs.task.revision":"rev-7","deployment.environment":"prod","k8s.namespace.name":"shop"}`,
			},
			wantEventName: "",
			wantResources: map[string]string{"service.name": "fallback", "k8s.namespace.name": "shop"},
		},
		{
			name: "SignozDeploymentEventFillsFields",
			row: DeploymentRow{
				Signal:           telemetrytypes.SignalLogs,
				Service:          "api",
				Environment:      "prod",
				Version:          "6.0.0",
				ServiceAttribute: "service.name",
				VersionAttribute: "service.version",
				EventName:        EventNameSignozDeployment,
				Labels:           `{"service.name":"api","service.version":"6.0.0","deployment.environment.name":"prod","k8s.namespace.name":"shop"}`,
				Attributes: map[string]string{
					deploymentStatusKey:   "succeeded",
					deploymentIDKey:       "run-6",
					vcsRevisionKey:        "abc123",
					vcsRefNameKey:         "release/6.0",
					vcsRepositoryURLKey:   "https://github.com/acme/api",
					cicdPipelineRunURLKey: "https://github.com/acme/api/actions/runs/6",
				},
			},
			wantStatus:       "succeeded",
			wantEventName:    EventNameSignozDeployment,
			wantDeploymentID: "run-6",
			wantResources:    map[string]string{"k8s.namespace.name": "shop"},
		},
		{
			name: "OrdinaryLogLeavesEventFieldsEmpty",
			row: DeploymentRow{
				Signal:           telemetrytypes.SignalLogs,
				Service:          "api",
				Environment:      "prod",
				Version:          "6.0.0",
				ServiceAttribute: "service.name",
				VersionAttribute: "service.version",
				EventName:        "other.event",
				Labels:           `{"service.name":"api","service.version":"6.0.0","deployment.environment.name":"prod"}`,
				Attributes:       map[string]string{deploymentStatusKey: "succeeded", deploymentIDKey: "run-6"},
			},
			wantStatus:       "",
			wantEventName:    "other.event",
			wantDeploymentID: "",
			wantResources:    map[string]string{},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec, err := NewDeploymentSpecFromRow(testCase.row)
			require.NoError(t, err)
			assert.Equal(t, testCase.wantStatus, spec.Status)
			assert.Equal(t, testCase.wantEventName, spec.EventName)
			assert.Equal(t, testCase.wantDeploymentID, spec.DeploymentID)
			assert.Equal(t, testCase.wantResources, spec.ResourceAttributes)
			assert.Equal(t, testCase.row.ServiceAttribute, spec.ServiceAttribute)
			assert.Equal(t, testCase.row.VersionAttribute, spec.VersionAttribute)
		})
	}
}

func TestMergeDeploymentsEarliestAndTieFirstInputWins(t *testing.T) {
	traces := []DeploymentSpec{
		{Service: "checkout", Environment: "prod", Version: "1.1.0", Signal: telemetrytypes.SignalTraces, FirstSeen: 2000},
		{Service: "worker", Environment: "prod", Version: "3.0.0", Signal: telemetrytypes.SignalTraces, FirstSeen: 3000},
	}
	logs := []DeploymentSpec{
		{Service: "checkout", Environment: "prod", Version: "1.1.0", Signal: telemetrytypes.SignalLogs, FirstSeen: 1000},
		{Service: "worker", Environment: "prod", Version: "3.0.0", Signal: telemetrytypes.SignalLogs, FirstSeen: 3000},
	}

	merged := MergeDeployments(traces, logs)
	require.Len(t, merged, 2)
	assert.Equal(t, telemetrytypes.SignalLogs, merged[0].Signal)
	assert.Equal(t, int64(1000), merged[0].FirstSeen)
	assert.Equal(t, telemetrytypes.SignalTraces, merged[1].Signal)
	assert.Equal(t, int64(3000), merged[1].FirstSeen)
}

func TestApplyPagination(t *testing.T) {
	specs := []DeploymentSpec{
		{Service: "c", FirstSeen: 3000},
		{Service: "a", FirstSeen: 1000},
		{Service: "b", FirstSeen: 2000},
	}

	page, total := ApplyPagination(specs, 1, 1, qbtypes.OrderDirectionAsc)
	assert.Equal(t, 3, total)
	require.Len(t, page, 1)
	assert.Equal(t, "b", page[0].Service)

	page, total = ApplyPagination(specs, 0, 2, qbtypes.OrderDirectionDesc)
	assert.Equal(t, 3, total)
	require.Len(t, page, 2)
	assert.Equal(t, "c", page[0].Service)
	assert.Equal(t, "b", page[1].Service)

	page, total = ApplyPagination(specs, 5, 2, qbtypes.OrderDirectionAsc)
	assert.Equal(t, 3, total)
	assert.Empty(t, page)
}

func TestPostableChangesValidation(t *testing.T) {
	now := int64(1_700_000_000_000)
	valid := func() *PostableChanges {
		return &PostableChanges{
			Kind:  KindDeployment,
			Start: now,
			End:   now + 60_000,
			Limit: 50,
		}
	}

	testCases := []struct {
		name    string
		mutate  func(*PostableChanges)
		wantErr string
	}{
		{name: "Valid", mutate: func(*PostableChanges) {}},
		{name: "MissingKind", mutate: func(r *PostableChanges) { r.Kind = Kind{} }, wantErr: "invalid kind"},
		{name: "WrongKind", mutate: func(r *PostableChanges) { r.Kind = Kind{valuerNewString("release")} }, wantErr: "invalid kind"},
		{name: "MissingStart", mutate: func(r *PostableChanges) { r.Start = 0 }, wantErr: "start must be greater than 0"},
		{name: "MissingEnd", mutate: func(r *PostableChanges) { r.End = 0 }, wantErr: "end must be greater than 0"},
		{name: "StartAfterEnd", mutate: func(r *PostableChanges) { r.End = r.Start }, wantErr: "must be less than end"},
		{name: "UnknownSignal", mutate: func(r *PostableChanges) { r.Signals = []telemetrytypes.Signal{telemetrytypes.SignalMetrics} }, wantErr: "invalid signal"},
		{name: "MissingLimit", mutate: func(r *PostableChanges) { r.Limit = 0 }, wantErr: "limit must be greater than 0"},
		{name: "NegativeOffset", mutate: func(r *PostableChanges) { r.Offset = -1 }, wantErr: "offset cannot be negative"},
		{name: "WrongOrderByKey", mutate: func(r *PostableChanges) {
			r.OrderBy = &qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service"}}}
		}, wantErr: "invalid order by key"},
		{name: "WrongOrderByDirection", mutate: func(r *PostableChanges) {
			r.OrderBy = &qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: TimeOrderByKey}}, Direction: qbtypes.OrderDirection{String: valuerNewString("sideways")}}
		}, wantErr: "invalid order by direction"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := valid()
			testCase.mutate(req)
			err := req.Validate()
			if testCase.wantErr == "" {
				require.NoError(t, err)
				return
			}
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.wantErr)
		})
	}
}

func TestPostableChangesClampsLimit(t *testing.T) {
	req := &PostableChanges{Kind: KindDeployment, Start: 1000, End: 2000, Limit: 9000}
	require.NoError(t, req.Validate())
	assert.Equal(t, MaxLimit, req.Limit)
}

func TestPostableOverlaysValidation(t *testing.T) {
	now := int64(1_700_000_000_000)
	valid := func() *PostableOverlays {
		return &PostableOverlays{Kind: KindDeployment, Start: now, End: now + 60_000, Limit: 50}
	}

	req := valid()
	require.NoError(t, req.Validate())

	offset := 1
	req = valid()
	req.Offset = &offset
	require.ErrorContains(t, req.Validate(), "offset is not supported")

	req = valid()
	req.OrderBy = &qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: TimeOrderByKey}}}
	require.ErrorContains(t, req.Validate(), "orderBy is not supported")

	req = valid()
	req.Limit = 9000
	require.NoError(t, req.Validate())
	assert.Equal(t, MaxLimit, req.Limit)
}

func TestUnmarshalValidates(t *testing.T) {
	var req PostableChanges
	err := json.Unmarshal([]byte(`{"kind":"deployment","start":1000,"end":2000,"limit":9000}`), &req)
	require.NoError(t, err)
	assert.Equal(t, MaxLimit, req.Limit)

	err = json.Unmarshal([]byte(`{"kind":"release","start":1000,"end":2000,"limit":10}`), &req)
	require.Error(t, err)
}

func TestResolvedSignals(t *testing.T) {
	req := &PostableChanges{}
	assert.Equal(t, []telemetrytypes.Signal{telemetrytypes.SignalTraces, telemetrytypes.SignalLogs}, req.ResolvedSignals())

	req.Signals = []telemetrytypes.Signal{telemetrytypes.SignalLogs, telemetrytypes.SignalLogs}
	assert.Equal(t, []telemetrytypes.Signal{telemetrytypes.SignalLogs}, req.ResolvedSignals())
}

// valuerNewString keeps the test independent of valuer's package-level helpers.
func valuerNewString(value string) valuer.String {
	return valuer.NewString(value)
}
