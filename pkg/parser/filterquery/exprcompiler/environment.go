package exprcompiler

import (
	"reflect"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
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

type pathKind int

const (
	// dynamicPath reads attributes['k'] or resource['k']: nil when the span or
	// log record lacks the key, and whatever type the SDK sent otherwise.
	dynamicPath pathKind = iota
	textPath
	numberPath
	boolPath
)

type environment struct {
	signal  telemetrytypes.Signal
	storage qbtypes.Storage
	// fields are the environment's own names, by the name a program reads.
	fields map[string]pathKind
	sample any
}

func newEnvironment(signal telemetrytypes.Signal) (*environment, error) {
	switch signal {
	case telemetrytypes.SignalTraces:
		return &environment{signal: signal, storage: tracestelemetryschema.NewStorage(nil), fields: extractFieldKinds(spanEnvironment{}), sample: spanEnvironment{}}, nil
	case telemetrytypes.SignalLogs:
		return &environment{signal: signal, storage: logstelemetryschema.NewStorage(), fields: extractFieldKinds(logEnvironment{}), sample: logEnvironment{}}, nil
	}
	return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "signal must be %q or %q, got %q", telemetrytypes.SignalTraces.StringValue(), telemetrytypes.SignalLogs.StringValue(), signal.StringValue())
}

func extractFieldKinds(sample any) map[string]pathKind {
	kinds := map[string]pathKind{}
	sampleType := reflect.TypeOf(sample)
	for i := range sampleType.NumField() {
		field := sampleType.Field(i)
		switch field.Type.Kind() {
		case reflect.String:
			kinds[field.Tag.Get("expr")] = textPath
		case reflect.Bool:
			kinds[field.Tag.Get("expr")] = boolPath
		case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
			reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64,
			reflect.Float32, reflect.Float64:
			kinds[field.Tag.Get("expr")] = numberPath
		}
	}
	return kinds
}
