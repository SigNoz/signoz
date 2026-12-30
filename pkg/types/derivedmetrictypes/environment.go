package derivedmetrictypes

import (
	"fmt"

	baseplateerrors "github.com/SigNoz/baseplate.go/errors"
	"github.com/SigNoz/baseplate.go/expr"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

// TODO(namanv3): use the connector's programenv.Span and programenv.Log once
// signoz depends on a collector release that has them.
type spanEnvironment struct {
	Name               string `expr:"name"`
	KindString         string `expr:"kind_string"`
	DurationNano       uint64 `expr:"duration_nano"`
	StatusCodeString   string `expr:"status_code_string"`
	TraceID            string `expr:"trace_id"`
	SpanID             string `expr:"span_id"`
	ParentSpanID       string `expr:"parent_span_id"`
	TraceState         string `expr:"trace_state"`
	HasError           bool   `expr:"has_error"`
	ResponseStatusCode string `expr:"response_status_code"`
	HTTPURL            string `expr:"http_url"`
	HTTPMethod         string `expr:"http_method"`
	HTTPHost           string `expr:"http_host"`
	DBName             string `expr:"db_name"`
	DBOperation        string `expr:"db_operation"`
	ExternalHTTPURL    string `expr:"external_http_url"`
	ExternalHTTPMethod string `expr:"external_http_method"`

	Attributes map[string]any `expr:"attributes"`
	Resource   map[string]any `expr:"resource"`
}

type logEnvironment struct {
	Body           string `expr:"body"`
	SeverityText   string `expr:"severity_text"`
	SeverityNumber uint8  `expr:"severity_number"`
	TraceID        string `expr:"trace_id"`
	SpanID         string `expr:"span_id"`
	ScopeName      string `expr:"scope_name"`

	Attributes map[string]any `expr:"attributes"`
	Resource   map[string]any `expr:"resource"`
}

// compileFilter compiles filter as the connector does when its config loads,
// so a filter the connector would refuse is refused at creation. An empty
// filter matches every span or log record.
func compileFilter(signal telemetrytypes.Signal, filter string) error {
	if filter == "" {
		return nil
	}

	if _, err := expr.Compile(filter, newEnvironment(signal)); err != nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "filter: %s", describeCompileError(err))
	}
	return nil
}

func compileValue(signal telemetrytypes.Signal, value string) error {
	if _, err := expr.CompileValue(value, newEnvironment(signal)); err != nil {
		return errors.NewInvalidInputf(ErrCodeDerivedMetricInvalidInput, "aggregation.spec.value: %s", describeCompileError(err))
	}
	return nil
}

// describeCompileError keeps the message and the line and column, and drops
// the source line baseplate prints under them.
func describeCompileError(err error) string {
	message := baseplateerrors.MessageOf(err)
	if position, ok := baseplateerrors.AsType[*expr.PositionError](err); ok {
		return fmt.Sprintf("%s at %d:%d", message, position.Line, position.Column)
	}
	return message
}

func newEnvironment(signal telemetrytypes.Signal) expr.Env {
	if signal == telemetrytypes.SignalLogs {
		return expr.TypedStatic(logEnvironment{})
	}
	return expr.TypedStatic(spanEnvironment{})
}
