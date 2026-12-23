package changetypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewDeploymentSpecFromStorableDeployment(t *testing.T) {
	testCases := []struct {
		name               string
		storableDeployment StorableDeployment
		want               DeploymentSpec
		wantJSON           string
	}{
		{
			name: "DetectedFromTraces_EvidenceSet_EventNil",
			storableDeployment: StorableDeployment{
				FirstSeenUnixMilli: 100, LastSeenUnixMilli: 900, Signal: "traces", Source: "detected",
				Labels:   map[string]string{LabelServiceName: "checkout", LabelEnvironmentName: "prod", LabelServiceVersion: "1.42.0", "k8s.namespace.name": "shop"},
				Metadata: map[string]string{MetadataServiceAttribute: "service.name", MetadataVersionAttribute: "service.version", MetadataTraceID: "trace-a", MetadataSpanID: "span-a"},
			},
			want: DeploymentSpec{
				Source: SourceDetected, Signal: telemetrytypes.SignalTraces,
				Service: "checkout", Environment: "prod", Version: "1.42.0",
				ServiceAttribute: "service.name", VersionAttribute: "service.version",
				FirstSeen: 100, LastSeen: 900,
				Evidence: DeploymentEvidence{TraceID: "trace-a", SpanID: "span-a"},
				Labels:   map[string]string{"k8s.namespace.name": "shop"},
			},
			wantJSON: `{"source":"detected","signal":"traces","service":"checkout","environment":"prod","version":"1.42.0","serviceAttribute":"service.name","versionAttribute":"service.version","firstSeen":100,"lastSeen":900,"evidence":{"traceId":"trace-a","spanId":"span-a"},"event":null,"labels":{"k8s.namespace.name":"shop"}}`,
		},
		{
			name: "Pushed_EventFilled_AttributesDefaulted",
			storableDeployment: StorableDeployment{
				FirstSeenUnixMilli: 200, LastSeenUnixMilli: 200, Signal: "logs", Source: "pushed", EventName: "signoz.deployment",
				Labels:   map[string]string{LabelServiceName: "cart", LabelEnvironmentName: "staging", LabelServiceVersion: "2.4.0"},
				Metadata: map[string]string{MetadataLogID: "log-b", MetadataDeploymentStatus: "failed", MetadataDeploymentID: "run-7", MetadataVCSRevision: "9f1c2ab"},
			},
			want: DeploymentSpec{
				Source: SourcePushed, Signal: telemetrytypes.SignalLogs,
				Service: "cart", Environment: "staging", Version: "2.4.0",
				ServiceAttribute: LabelServiceName, VersionAttribute: LabelServiceVersion,
				FirstSeen: 200, LastSeen: 200,
				Evidence: DeploymentEvidence{LogID: "log-b"},
				Event:    &DeploymentEvent{Name: "signoz.deployment", Status: "failed", DeploymentID: "run-7", VCSRevision: "9f1c2ab"},
				Labels:   map[string]string{},
			},
			wantJSON: `{"source":"pushed","signal":"logs","service":"cart","environment":"staging","version":"2.4.0","serviceAttribute":"service.name","versionAttribute":"service.version","firstSeen":200,"lastSeen":200,"evidence":{"logId":"log-b"},"event":{"name":"signoz.deployment","status":"failed","deploymentId":"run-7","vcsRevision":"9f1c2ab"},"labels":{}}`,
		},
		{
			name: "BackfilledFromLogs_EvidenceEmpty",
			storableDeployment: StorableDeployment{
				FirstSeenUnixMilli: 300, LastSeenUnixMilli: 400, Signal: "logs", Source: "detected",
				Labels:   map[string]string{LabelServiceName: "billing-task", LabelServiceVersion: "17"},
				Metadata: map[string]string{MetadataServiceAttribute: "aws.ecs.task.family", MetadataVersionAttribute: "aws.ecs.task.revision", "backfilled": "true"},
			},
			want: DeploymentSpec{
				Source: SourceDetected, Signal: telemetrytypes.SignalLogs,
				Service: "billing-task", Version: "17",
				ServiceAttribute: "aws.ecs.task.family", VersionAttribute: "aws.ecs.task.revision",
				FirstSeen: 300, LastSeen: 400,
				Labels: map[string]string{},
			},
			wantJSON: `{"source":"detected","signal":"logs","service":"billing-task","environment":"","version":"17","serviceAttribute":"aws.ecs.task.family","versionAttribute":"aws.ecs.task.revision","firstSeen":300,"lastSeen":400,"evidence":{},"event":null,"labels":{}}`,
		},
		{
			name: "DetectedFromMetrics_MetricNameAsEvidence",
			storableDeployment: StorableDeployment{
				FirstSeenUnixMilli: 500, LastSeenUnixMilli: 600, Signal: "metrics", Source: "detected",
				Labels:   map[string]string{LabelServiceName: "redis-1", LabelServiceVersion: "7.2"},
				Metadata: map[string]string{MetadataServiceAttribute: "server.address", MetadataVersionAttribute: "redis.version", MetadataMetricName: "redis.uptime"},
			},
			want: DeploymentSpec{
				Source: SourceDetected, Signal: telemetrytypes.SignalMetrics,
				Service: "redis-1", Version: "7.2",
				ServiceAttribute: "server.address", VersionAttribute: "redis.version",
				FirstSeen: 500, LastSeen: 600,
				Evidence: DeploymentEvidence{MetricName: "redis.uptime"},
				Labels:   map[string]string{},
			},
			wantJSON: `{"source":"detected","signal":"metrics","service":"redis-1","environment":"","version":"7.2","serviceAttribute":"server.address","versionAttribute":"redis.version","firstSeen":500,"lastSeen":600,"evidence":{"metricName":"redis.uptime"},"event":null,"labels":{}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			spec := NewDeploymentSpecFromStorableDeployment(&testCase.storableDeployment)
			assert.Equal(t, testCase.want, spec)

			encoded, err := json.Marshal(spec)
			require.NoError(t, err)
			assert.JSONEq(t, testCase.wantJSON, string(encoded))
		})
	}
}

func TestNewChangesFromStorableDeployments(t *testing.T) {
	testCases := []struct {
		name                string
		storableDeployments []*StorableDeployment
		wantServices        []string
	}{
		{name: "NoRows_EmptySlice", storableDeployments: nil, wantServices: []string{}},
		{
			name: "TwoRows_OrderKept",
			storableDeployments: []*StorableDeployment{
				{Source: "detected", Labels: map[string]string{LabelServiceName: "search"}},
				{Source: "pushed", Labels: map[string]string{LabelServiceName: "payments"}},
			},
			wantServices: []string{"search", "payments"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			changes := NewChangesFromStorableDeployments(testCase.storableDeployments)
			require.Len(t, changes, len(testCase.wantServices))

			for index, change := range changes {
				assert.Equal(t, KindDeployment, change.Kind)
				spec, ok := change.Spec.(DeploymentSpec)
				require.True(t, ok, "expected DeploymentSpec, got %T", change.Spec)
				assert.Equal(t, testCase.wantServices[index], spec.Service)
			}
		})
	}
}
