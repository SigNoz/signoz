package implchanges

import (
	"context"

	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// The queries are not wired yet: every method returns fixed sample rows and never reads telemetryStore.
type store struct {
	telemetryStore telemetrystore.TelemetryStore
}

func NewStore(telemetryStore telemetrystore.TelemetryStore) changetypes.Store {
	return &store{telemetryStore: telemetryStore}
}

func (store *store) ListDeployments(_ context.Context, _ valuer.UUID, _ *changetypes.Query) ([]*changetypes.StorableDeployment, uint64, error) {
	storableDeployments := []*changetypes.StorableDeployment{
		{
			FirstSeenUnixMilli: 1793042530118,
			LastSeenUnixMilli:  1793086200000,
			Signal:             telemetrytypes.SignalTraces.StringValue(),
			Source:             changetypes.SourceDetected.StringValue(),
			Labels: map[string]string{
				changetypes.LabelServiceName:     "checkout",
				changetypes.LabelEnvironmentName: "prod",
				changetypes.LabelServiceVersion:  "1.42.0",
				"k8s.cluster.name":               "prod-us-1",
				"k8s.namespace.name":             "shop",
				"k8s.deployment.name":            "checkout",
			},
			Metadata: map[string]string{
				changetypes.MetadataServiceAttribute: changetypes.LabelServiceName,
				changetypes.MetadataVersionAttribute: changetypes.LabelServiceVersion,
				changetypes.MetadataTraceID:          "07d59d18b86182bb130f2e3ae4c98b65",
				changetypes.MetadataSpanID:           "d3e64833a1d0d12d",
			},
		},
		{
			FirstSeenUnixMilli: 1793049311902,
			LastSeenUnixMilli:  1793084400000,
			Signal:             telemetrytypes.SignalLogs.StringValue(),
			Source:             changetypes.SourcePushed.StringValue(),
			EventName:          "signoz.deployment",
			Labels: map[string]string{
				changetypes.LabelServiceName:     "cart",
				changetypes.LabelEnvironmentName: "prod",
				changetypes.LabelServiceVersion:  "2.4.0",
				"k8s.cluster.name":               "prod-us-1",
				"k8s.namespace.name":             "shop",
				"k8s.statefulset.name":           "cart",
			},
			Metadata: map[string]string{
				changetypes.MetadataLogID:            "0mGqMCaA05jlsFkfBsqPalXKHmS",
				changetypes.MetadataDeploymentStatus: "succeeded",
				changetypes.MetadataDeploymentID:     "9182736455",
				changetypes.MetadataVCSRevision:      "9f1c2ab",
				changetypes.MetadataVCSRefName:       "main",
				changetypes.MetadataVCSRepositoryURL: "https://github.com/acme/cart",
				changetypes.MetadataPipelineRunURL:   "https://github.com/acme/cart/actions/runs/9182736455",
			},
		},
	}

	return storableDeployments, uint64(len(storableDeployments)), nil
}

func (store *store) ListFieldKeys(_ context.Context, _ valuer.UUID, _ *changetypes.FieldsQuery) ([]string, error) {
	return []string{
		changetypes.LabelServiceName,
		changetypes.LabelEnvironmentName,
		changetypes.LabelServiceVersion,
		"k8s.cluster.name",
		"k8s.namespace.name",
		changetypes.MetadataDeploymentStatus,
	}, nil
}

func (store *store) ListFieldValues(_ context.Context, _ valuer.UUID, _ *changetypes.FieldsQuery) ([]string, error) {
	return []string{"cart", "checkout"}, nil
}

func (store *store) ListHistoryAvailableFrom(_ context.Context, _ valuer.UUID, _ changetypes.Kind) (map[telemetrytypes.Signal]int64, error) {
	return map[telemetrytypes.Signal]int64{
		telemetrytypes.SignalTraces:  1791792000000,
		telemetrytypes.SignalLogs:    1791792000000,
		telemetrytypes.SignalMetrics: 1790496000000,
	}, nil
}
