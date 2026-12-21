package derivedmetrictypes

import (
	"time"

	"github.com/SigNoz/signoz/pkg/types/opamptypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const (
	// pushQuietPeriod lets a burst of creates and deletes, such as a good and
	// total pair for an SLO or a Terraform apply, go out as one push.
	pushQuietPeriod = 10 * time.Second

	// minPushInterval bounds how often collectors restart for definitions
	// until the restart gap is measured.
	minPushInterval = time.Minute
)

var (
	DeployStatusPending    = DeployStatus{valuer.NewString("pending")}
	DeployStatusInProgress = DeployStatus{valuer.NewString("in_progress")}
	DeployStatusDeployed   = DeployStatus{valuer.NewString("deployed")}
	DeployStatusFailed     = DeployStatus{valuer.NewString("failed")}
)

// Deployment is the state of the latest version of the definitions sent to
// collectors. Every create and delete makes a version.
type Deployment struct {
	Version int          `json:"version" required:"true" description:"The latest version of the definitions; every create and delete makes one."`
	Status  DeployStatus `json:"status" required:"true" description:"pending until the version is pushed, in_progress until a collector reports it, then deployed or failed as the last collector to report it says."`
	Message string       `json:"message" required:"true" description:"The last collector's report, naming the collector when it failed."`
}

type DeployStatus struct{ valuer.String }

func NewDeployment(version *opamptypes.AgentConfigVersion) *Deployment {
	return &Deployment{Version: version.Version, Status: newDeployStatus(version.DeployStatus), Message: version.DeployResult}
}

// NextPushAt is ten seconds after the last change, but no later than a minute
// after the first change still waiting, so a stream of changes goes out once a
// minute. It is never within a minute of the previous push.
func NextPushAt(lastChange, firstChange, lastPush time.Time) time.Time {
	pushAt := lastChange.Add(pushQuietPeriod)
	if latest := firstChange.Add(minPushInterval); latest.Before(pushAt) {
		pushAt = latest
	}

	if earliest := lastPush.Add(minPushInterval); pushAt.Before(earliest) {
		return earliest
	}
	return pushAt
}

func (DeployStatus) Enum() []any {
	return []any{DeployStatusPending, DeployStatusInProgress, DeployStatusDeployed, DeployStatusFailed}
}

func newDeployStatus(status opamptypes.DeployStatus) DeployStatus {
	switch status {
	case opamptypes.DeployInitiated, opamptypes.Deploying:
		return DeployStatusInProgress
	case opamptypes.Deployed:
		return DeployStatusDeployed
	case opamptypes.DeployFailed:
		return DeployStatusFailed
	default:
		return DeployStatusPending
	}
}
