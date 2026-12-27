package changetypes

import (
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	LabelServiceName     = "service.name"
	LabelEnvironmentName = "deployment.environment.name"
	LabelServiceVersion  = "service.version"

	MetadataServiceAttribute = "service_attribute"
	MetadataVersionAttribute = "version_attribute"
	MetadataTraceID          = "trace_id"
	MetadataSpanID           = "span_id"
	MetadataLogID            = "log_id"
	MetadataMetricName       = "metric_name"
	MetadataDeploymentStatus = "deployment.status"
	MetadataDeploymentID     = "deployment.id"
	MetadataVCSRevision      = "vcs.ref.head.revision"
	MetadataVCSRefName       = "vcs.ref.head.name"
	MetadataVCSRepositoryURL = "vcs.repository.url.full"
	MetadataPipelineRunURL   = "cicd.pipeline.run.url.full"
)

type DeploymentSpec struct {
	Source           Source                `json:"source" required:"true" description:"How the deployment was learnt: detected from telemetry or pushed as an event."`
	Signal           telemetrytypes.Signal `json:"signal" required:"true" description:"The telemetry that carried the earliest row. A pushed event reads as logs."`
	Service          string                `json:"service" required:"true"`
	Environment      string                `json:"environment" required:"true"`
	Version          string                `json:"version" required:"true"`
	ServiceAttribute string                `json:"serviceAttribute" required:"true" description:"The attribute the service name was read from."`
	VersionAttribute string                `json:"versionAttribute" required:"true" description:"The attribute the version was read from."`
	FirstSeen        int64                 `json:"firstSeen" required:"true" description:"Epoch milliseconds of the earliest matching row."`
	LastSeen         int64                 `json:"lastSeen" required:"true" description:"Epoch milliseconds the version was last reported, accurate to 30 minutes."`
	Evidence         DeploymentEvidence    `json:"evidence" required:"true" description:"The trace, log or metric that showed the version. Only the fields its row has."`
	Event            *DeploymentEvent      `json:"event" required:"true" nullable:"true" description:"What the pipeline sent. Null unless the earliest row is a pushed event."`
	Labels           map[string]string     `json:"labels" required:"true" nullable:"false" description:"Resource labels of the earliest row, without service, environment and version."`
}

type DeploymentEvidence struct {
	TraceID    string `json:"traceId,omitempty"`
	SpanID     string `json:"spanId,omitempty"`
	LogID      string `json:"logId,omitempty"`
	MetricName string `json:"metricName,omitempty"`
}

type DeploymentEvent struct {
	Name             string `json:"name" required:"true"`
	Status           string `json:"status,omitempty"`
	DeploymentID     string `json:"deploymentId,omitempty"`
	VCSRevision      string `json:"vcsRevision,omitempty"`
	VCSRefName       string `json:"vcsRefName,omitempty"`
	VCSRepositoryURL string `json:"vcsRepositoryUrl,omitempty"`
	PipelineRunURL   string `json:"pipelineRunUrl,omitempty"`
}

// StorableDeployment is one grouped row of the changes table: the earliest matching row of a service, environment and version.
type StorableDeployment struct {
	FirstSeenUnixMilli int64
	LastSeenUnixMilli  int64
	Signal             string
	Source             string
	EventName          string
	Labels             map[string]string
	Metadata           map[string]string
}

func NewChangesFromStorableDeployments(storableDeployments []*StorableDeployment) []Change {
	changes := make([]Change, 0, len(storableDeployments))

	for _, storableDeployment := range storableDeployments {
		changes = append(changes, Change{Kind: KindDeployment, Spec: NewDeploymentSpecFromStorableDeployment(storableDeployment)})
	}

	return changes
}

func NewDeploymentSpecFromStorableDeployment(storableDeployment *StorableDeployment) DeploymentSpec {
	source := Source{valuer.NewString(storableDeployment.Source)}

	spec := DeploymentSpec{
		Source:           source,
		Signal:           telemetrytypes.Signal{String: valuer.NewString(storableDeployment.Signal)},
		Service:          storableDeployment.Labels[LabelServiceName],
		Environment:      storableDeployment.Labels[LabelEnvironmentName],
		Version:          storableDeployment.Labels[LabelServiceVersion],
		ServiceAttribute: storableDeployment.Metadata[MetadataServiceAttribute],
		VersionAttribute: storableDeployment.Metadata[MetadataVersionAttribute],
		FirstSeen:        storableDeployment.FirstSeenUnixMilli,
		LastSeen:         storableDeployment.LastSeenUnixMilli,
		Evidence: DeploymentEvidence{
			TraceID:    storableDeployment.Metadata[MetadataTraceID],
			SpanID:     storableDeployment.Metadata[MetadataSpanID],
			LogID:      storableDeployment.Metadata[MetadataLogID],
			MetricName: storableDeployment.Metadata[MetadataMetricName],
		},
		Labels: newLabelsWithoutIdentity(storableDeployment.Labels),
	}

	if source == SourcePushed {
		spec.ServiceAttribute = LabelServiceName
		spec.VersionAttribute = LabelServiceVersion
		spec.Event = &DeploymentEvent{
			Name:             storableDeployment.EventName,
			Status:           storableDeployment.Metadata[MetadataDeploymentStatus],
			DeploymentID:     storableDeployment.Metadata[MetadataDeploymentID],
			VCSRevision:      storableDeployment.Metadata[MetadataVCSRevision],
			VCSRefName:       storableDeployment.Metadata[MetadataVCSRefName],
			VCSRepositoryURL: storableDeployment.Metadata[MetadataVCSRepositoryURL],
			PipelineRunURL:   storableDeployment.Metadata[MetadataPipelineRunURL],
		}
	}

	return spec
}

func newLabelsWithoutIdentity(labels map[string]string) map[string]string {
	withoutIdentity := make(map[string]string, len(labels))

	for key, value := range labels {
		if key == LabelServiceName || key == LabelEnvironmentName || key == LabelServiceVersion {
			continue
		}

		withoutIdentity[key] = value
	}

	return withoutIdentity
}
