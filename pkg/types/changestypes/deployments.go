package changestypes

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"sort"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	EventNameSignozDeployment = "signoz.deployment"

	deploymentStatusKey   = "deployment.status"
	deploymentIDKey       = "deployment.id"
	vcsRevisionKey        = "vcs.ref.head.revision"
	vcsRefNameKey         = "vcs.ref.head.name"
	vcsRepositoryURLKey   = "vcs.repository.url.full"
	cicdPipelineRunURLKey = "cicd.pipeline.run.url.full"
)

var environmentKeys = []string{"deployment.environment.name", "deployment.environment"}

// DeploymentSpec is one detected deployment marker.
type DeploymentSpec struct {
	ID                 string                `json:"id" required:"true"`
	Signal             telemetrytypes.Signal `json:"signal" required:"true"`
	Service            string                `json:"service" required:"true"`
	Environment        string                `json:"environment" required:"true"`
	Version            string                `json:"version" required:"true"`
	ServiceAttribute   string                `json:"serviceAttribute" required:"true"`
	VersionAttribute   string                `json:"versionAttribute" required:"true"`
	FirstSeen          int64                 `json:"firstSeen" required:"true"`
	TraceID            string                `json:"traceId" required:"true"`
	SpanID             string                `json:"spanId" required:"true"`
	LogID              string                `json:"logId" required:"true"`
	EventName          string                `json:"eventName" required:"true"`
	Status             string                `json:"status" required:"true"`
	DeploymentID       string                `json:"deploymentId" required:"true"`
	VCSRevision        string                `json:"vcsRevision" required:"true"`
	VCSRefName         string                `json:"vcsRefName" required:"true"`
	VCSRepositoryURL   string                `json:"vcsRepositoryUrl" required:"true"`
	PipelineRunURL     string                `json:"pipelineRunUrl" required:"true"`
	ResourceAttributes map[string]string     `json:"resourceAttributes" required:"true"`
}

// DeploymentRow is the storage shape one marker row is scanned into.
// FirstSeen is epoch milliseconds, Attributes are the log record attributes.
type DeploymentRow struct {
	Signal           telemetrytypes.Signal
	Service          string
	Environment      string
	Version          string
	ServiceAttribute string
	VersionAttribute string
	FirstSeen        int64
	TraceID          string
	SpanID           string
	LogID            string
	EventName        string
	Labels           string
	Attributes       map[string]string
}

func NewDeploymentSpecFromRow(row DeploymentRow) (DeploymentSpec, error) {
	resourceAttributes := map[string]string{}
	if row.Labels != "" {
		if err := json.Unmarshal([]byte(row.Labels), &resourceAttributes); err != nil {
			return DeploymentSpec{}, errors.WrapInternalf(err, errors.CodeInternal, "failed to parse resource labels for %s/%s/%s", row.Service, row.Environment, row.Version)
		}
	}
	for _, key := range []string{row.ServiceAttribute, row.VersionAttribute} {
		if key != "" {
			delete(resourceAttributes, key)
		}
	}
	for _, key := range environmentKeys {
		delete(resourceAttributes, key)
	}

	spec := DeploymentSpec{
		ID:                 NewDeploymentID(row.Service, row.Environment, row.Version),
		Signal:             row.Signal,
		Service:            row.Service,
		Environment:        row.Environment,
		Version:            row.Version,
		ServiceAttribute:   row.ServiceAttribute,
		VersionAttribute:   row.VersionAttribute,
		FirstSeen:          row.FirstSeen,
		TraceID:            row.TraceID,
		SpanID:             row.SpanID,
		LogID:              row.LogID,
		EventName:          row.EventName,
		ResourceAttributes: resourceAttributes,
	}
	if row.EventName == EventNameSignozDeployment {
		spec.Status = row.Attributes[deploymentStatusKey]
		spec.DeploymentID = row.Attributes[deploymentIDKey]
		spec.VCSRevision = row.Attributes[vcsRevisionKey]
		spec.VCSRefName = row.Attributes[vcsRefNameKey]
		spec.VCSRepositoryURL = row.Attributes[vcsRepositoryURLKey]
		spec.PipelineRunURL = row.Attributes[cicdPipelineRunURLKey]
	}

	return spec, nil
}

func NewDeploymentSpecsFromRows(rows []DeploymentRow) ([]DeploymentSpec, error) {
	specs := make([]DeploymentSpec, 0, len(rows))
	for _, row := range rows {
		spec, err := NewDeploymentSpecFromRow(row)
		if err != nil {
			return nil, err
		}
		specs = append(specs, spec)
	}
	return specs, nil
}

func NewDeploymentID(service, environment, version string) string {
	sum := sha256.Sum256([]byte(strings.Join([]string{service, environment, version}, "\x00")))
	return "dep_" + hex.EncodeToString(sum[:4])
}

// MergeDeployments keeps the earliest FirstSeen per (service, environment,
// version). On a tie the first input wins, so callers pass traces before logs.
func MergeDeployments(specs ...[]DeploymentSpec) []DeploymentSpec {
	byTuple := map[string]DeploymentSpec{}
	for _, list := range specs {
		for _, spec := range list {
			key := strings.Join([]string{spec.Service, spec.Environment, spec.Version}, "\x00")
			existing, ok := byTuple[key]
			if !ok || spec.FirstSeen < existing.FirstSeen {
				byTuple[key] = spec
			}
		}
	}

	merged := make([]DeploymentSpec, 0, len(byTuple))
	for _, spec := range byTuple {
		merged = append(merged, spec)
	}
	sortDeployments(merged, qbtypes.OrderDirectionAsc)
	return merged
}

// EarliestHistoryEdge returns the smallest non-zero edge, 0 when no signal has
// history.
func EarliestHistoryEdge(edges ...int64) int64 {
	var earliest int64
	for _, edge := range edges {
		if edge != 0 && (earliest == 0 || edge < earliest) {
			earliest = edge
		}
	}
	return earliest
}

func NewChangesFromDeployments(specs []DeploymentSpec, total int, historyAvailableFrom int64, warning *qbtypes.QueryWarnData) *Changes {
	records := make([]Change, 0, len(specs))
	for _, spec := range specs {
		records = append(records, Change{Kind: KindDeployment, Spec: spec})
	}
	return &Changes{Records: records, Total: total, HistoryAvailableFrom: historyAvailableFrom, Warning: warning}
}

// ApplyPagination orders by firstSeen in direction and returns the requested
// page plus the total number of merged records. limit is already clamped by
// request validation.
func ApplyPagination(specs []DeploymentSpec, offset, limit int, direction qbtypes.OrderDirection) ([]DeploymentSpec, int) {
	total := len(specs)
	sortDeployments(specs, direction)
	if offset >= total {
		return []DeploymentSpec{}, total
	}
	end := offset + limit
	if end > total {
		end = total
	}
	return specs[offset:end], total
}

func sortDeployments(specs []DeploymentSpec, direction qbtypes.OrderDirection) {
	sort.Slice(specs, func(i, j int) bool {
		if specs[i].FirstSeen != specs[j].FirstSeen {
			if direction == qbtypes.OrderDirectionDesc {
				return specs[i].FirstSeen > specs[j].FirstSeen
			}
			return specs[i].FirstSeen < specs[j].FirstSeen
		}
		if specs[i].Service != specs[j].Service {
			return specs[i].Service < specs[j].Service
		}
		if specs[i].Environment != specs[j].Environment {
			return specs[i].Environment < specs[j].Environment
		}
		return specs[i].Version < specs[j].Version
	})
}
