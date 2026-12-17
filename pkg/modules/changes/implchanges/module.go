package implchanges

import (
	"context"
	"fmt"
	"log/slog"
	"sync"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/statementbuilder/resourcefilter"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/changestypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	telemetryStore         telemetrystore.TelemetryStore
	telemetryMetadataStore telemetrytypes.MetadataStore
	storage                qbtypes.Storage
	logger                 *slog.Logger
}

func NewModule(
	telemetryStore telemetrystore.TelemetryStore,
	telemetryMetadataStore telemetrytypes.MetadataStore,
	providerSettings factory.ProviderSettings,
) changes.Module {
	return &module{
		telemetryStore:         telemetryStore,
		telemetryMetadataStore: telemetryMetadataStore,
		storage:                resourcefilter.NewStorage(),
		logger:                 providerSettings.Logger,
	}
}

type signalResult struct {
	specs    []changestypes.DeploymentSpec
	edge     int64
	warnings []string
	err      error
}

func (m *module) ListOverlays(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableOverlays) (*changestypes.Changes, error) {
	if err := req.Validate(); err != nil {
		return nil, err
	}

	return m.ListChanges(ctx, orgID, req.ToChanges())
}

func (m *module) ListChanges(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableChanges) (*changestypes.Changes, error) {
	if err := req.Validate(); err != nil {
		return nil, err
	}

	signals := req.ResolvedSignals()
	results := make(map[telemetrytypes.Signal]signalResult, len(signals))

	var (
		mu sync.Mutex
		wg sync.WaitGroup
	)
	for _, signal := range signals {
		signal := signal
		wg.Add(1)
		go func() {
			defer wg.Done()

			var result signalResult
			switch signal {
			case telemetrytypes.SignalTraces:
				rows, edge, warnings, err := m.queryTracesDeployments(ctx, orgID, req)
				result = buildSignalResult(rows, edge, warnings, err)
			case telemetrytypes.SignalLogs:
				rows, edge, warnings, err := m.queryLogsDeployments(ctx, orgID, req)
				result = buildSignalResult(rows, edge, warnings, err)
			default:
				result.err = errors.NewInternalf(errors.CodeInternal, "unsupported signal %q", signal.StringValue())
			}

			mu.Lock()
			results[signal] = result
			mu.Unlock()
		}()
	}
	wg.Wait()

	var (
		tracesSpecs []changestypes.DeploymentSpec
		logsSpecs   []changestypes.DeploymentSpec
		edges       []int64
		warnings    []string
		failures    int
		firstErr    error
	)
	for _, signal := range signals {
		result := results[signal]
		if result.err != nil {
			failures++
			if firstErr == nil {
				firstErr = result.err
			}
			warnings = append(warnings, fmt.Sprintf("failed to detect deployments from signal %q: %s", signal.StringValue(), result.err))
			continue
		}
		warnings = append(warnings, result.warnings...)
		edges = append(edges, result.edge)
		switch signal {
		case telemetrytypes.SignalTraces:
			tracesSpecs = result.specs
		case telemetrytypes.SignalLogs:
			logsSpecs = result.specs
		}
	}

	if failures == len(signals) && len(signals) > 0 {
		return nil, firstErr
	}

	merged := changestypes.MergeDeployments(tracesSpecs, logsSpecs)
	page, total := changestypes.ApplyPagination(merged, req.Offset, req.Limit, req.OrderDirection())

	return changestypes.NewChangesFromDeployments(
		page,
		total,
		changestypes.EarliestHistoryEdge(edges...),
		newWarning(warnings),
	), nil
}

func buildSignalResult(rows []changestypes.DeploymentRow, edge int64, warnings []string, err error) signalResult {
	if err != nil {
		return signalResult{err: err, edge: edge, warnings: warnings}
	}
	specs, err := changestypes.NewDeploymentSpecsFromRows(rows)
	if err != nil {
		return signalResult{err: err, edge: edge, warnings: warnings}
	}
	return signalResult{specs: specs, edge: edge, warnings: warnings}
}
