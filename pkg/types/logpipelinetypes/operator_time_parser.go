package logpipelinetypes

import (
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/types/pipelinetypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

type TimeParserSpec struct {
	ParseFrom  telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the timestamp from."`
	LayoutType TimeLayoutType                   `json:"layoutType" required:"true" description:"How layout is read."`
	Layout     TimeLayout                       `json:"layout" required:"true" description:"For epoch, the unit: s, ms, us, ns, s.ms, s.us or s.ns. For strptime, a format like %Y-%m-%dT%H:%M:%S%z."`
}

func (spec TimeParserSpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := spec.LayoutType.Validate(); err != nil {
		return withPath("layoutType", err)
	}

	return withPath("layout", spec.Layout.Validate(spec.LayoutType))
}

func (spec TimeParserSpec) Compile(id string, _ CompileContext) ([]pipelinetypes.PipelineOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return nil, withPath("parseFrom", err)
	}

	var condition string
	switch spec.LayoutType {
	case TimeLayoutTypeStrptime:
		regex, err := pipelinetypes.RegexForStrptimeLayout(string(spec.Layout))
		if err != nil {
			return nil, withPath("layout", newInvalidInputf("%s", err.Error()))
		}
		condition = fmt.Sprintf(`%s && %s matches "%s"`, check, parseFrom, regex)
	default:
		valueRegex := `^\\s*[0-9]+\\s*$`
		if strings.Contains(string(spec.Layout), ".") {
			valueRegex = `^\\s*[0-9]+\\.[0-9]+\\s*$`
		}
		condition = fmt.Sprintf(`%s && string(%s) matches "%s"`, check, parseFrom, valueRegex)
	}

	return []pipelinetypes.PipelineOperator{{Type: "time_parser", ID: id, ParseFrom: parseFrom, LayoutType: spec.LayoutType.StringValue(), Layout: string(spec.Layout), If: condition}}, nil
}

type operatorTimeParser struct {
	Kind string         `json:"kind" required:"true" enum:"time_parser" description:"The kind of operator."`
	Spec TimeParserSpec `json:"spec" required:"true" description:"Sets the timestamp of a log from one of its fields."`
}

func (operatorTimeParser) operatorKind() OperatorKind {
	return OperatorKindTimeParser
}

func (operatorTimeParser) schemaName() string {
	return "LogpipelinetypesOperatorTimeParser"
}

func (operatorTimeParser) newSpec() OperatorSpec {
	return &TimeParserSpec{}
}
