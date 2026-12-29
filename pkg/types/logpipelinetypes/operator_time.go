package logpipelinetypes

import (
	"fmt"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	TimeLayoutTypeEpoch    = TimeLayoutType{valuer.NewString("epoch")}
	TimeLayoutTypeStrptime = TimeLayoutType{valuer.NewString("strptime")}
)

var epochLayouts = []string{"s", "ms", "us", "ns", "s.ms", "s.us", "s.ns"}

type TimeSpec struct {
	ParseFrom  telemetrytypes.TelemetryFieldKey `json:"parseFrom" required:"true" description:"The field to read the timestamp from."`
	LayoutType TimeLayoutType                   `json:"layoutType" required:"true" description:"How layout is read."`
	Layout     TimeLayout                       `json:"layout" required:"true" description:"For epoch, the unit: s, ms, us, ns, s.ms, s.us or s.ns. For strptime, a format like %Y-%m-%dT%H:%M:%S%z."`
}

type TimeLayout string

type TimeLayoutType struct {
	valuer.String
}

func (spec TimeSpec) Validate() error {
	if err := validateField("parseFrom", spec.ParseFrom); err != nil {
		return err
	}
	if err := spec.LayoutType.Validate(); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "layoutType: %s", err.Error())
	}
	if err := spec.Layout.Validate(spec.LayoutType); err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "layout: %s", err.Error())
	}

	return nil
}

func (TimeLayoutType) Enum() []any {
	return []any{
		TimeLayoutTypeEpoch,
		TimeLayoutTypeStrptime,
	}
}

func (layoutType TimeLayoutType) Validate() error {
	switch layoutType {
	case TimeLayoutTypeEpoch, TimeLayoutTypeStrptime:
		return nil
	default:
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must be epoch or strptime")
	}
}

func (layout TimeLayout) Validate(layoutType TimeLayoutType) error {
	if layout == "" {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
	}

	switch layoutType {
	case TimeLayoutTypeEpoch:
		if !slices.Contains(epochLayouts, string(layout)) {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must be one of %s", strings.Join(epochLayouts, ", "))
		}
	case TimeLayoutTypeStrptime:
		if _, err := RegexForStrptimeLayout(string(layout)); err != nil {
			return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%s", err.Error())
		}
	}

	return nil
}

func (spec TimeSpec) Compile(id string, _ CompileContext) ([]StanzaOperator, error) {
	parseFrom := stanzaField(spec.ParseFrom)
	check, err := notNilCheck(parseFrom)
	if err != nil {
		return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "parseFrom: %s", err.Error())
	}

	var condition string
	switch spec.LayoutType {
	case TimeLayoutTypeStrptime:
		regex, err := RegexForStrptimeLayout(string(spec.Layout))
		if err != nil {
			return nil, errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "layout: %s", err.Error())
		}
		condition = fmt.Sprintf(`%s && %s matches "%s"`, check, parseFrom, regex)
	default:
		valueRegex := `^\\s*[0-9]+\\s*$`
		if strings.Contains(string(spec.Layout), ".") {
			valueRegex = `^\\s*[0-9]+\\.[0-9]+\\s*$`
		}
		condition = fmt.Sprintf(`%s && string(%s) matches "%s"`, check, parseFrom, valueRegex)
	}

	return []StanzaOperator{&StanzaTimeParser{StanzaBase: StanzaBase{Type: "time_parser", ID: id, If: condition}, ParseFrom: parseFrom, LayoutType: spec.LayoutType.StringValue(), Layout: string(spec.Layout)}}, nil
}

type StanzaTimeParser struct {
	StanzaBase `yaml:",inline"`
	ParseFrom  string `yaml:"parse_from,omitempty"`
	Layout     string `yaml:"layout,omitempty"`
	LayoutType string `yaml:"layout_type,omitempty"`
}

type operatorTime struct {
	Kind string   `json:"kind" required:"true" enum:"time" description:"The kind of operator."`
	Spec TimeSpec `json:"spec" required:"true" description:"Sets the timestamp of a log from one of its fields."`
}

func (operatorTime) operatorKind() OperatorKind {
	return OperatorKindTime
}

func (operatorTime) schemaName() string {
	return "LogpipelinetypesOperatorTime"
}

func (operatorTime) newSpec() OperatorSpec {
	return &TimeSpec{}
}
