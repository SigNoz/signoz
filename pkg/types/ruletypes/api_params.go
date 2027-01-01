package ruletypes

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/prometheus/alertmanager/config"
	"github.com/swaggest/jsonschema-go"

	"github.com/SigNoz/signoz/pkg/errors"
	signozjsonschema "github.com/SigNoz/signoz/pkg/jsonschema"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type AlertType string

const (
	AlertTypeMetric     AlertType = "METRIC_BASED_ALERT"
	AlertTypeTraces     AlertType = "TRACES_BASED_ALERT"
	AlertTypeLogs       AlertType = "LOGS_BASED_ALERT"
	AlertTypeExceptions AlertType = "EXCEPTIONS_BASED_ALERT"
	AlertTypeAITraces   AlertType = "AI_TRACES_BASED_ALERT"
)

// Enum implements jsonschema.Enum; returns the acceptable values for AlertType.
func (AlertType) Enum() []any {
	return []any{
		AlertTypeMetric,
		AlertTypeTraces,
		AlertTypeLogs,
		AlertTypeExceptions,
		AlertTypeAITraces,
	}
}

// BuilderQueryType returns the query type the alert type's builder queries
// carry; only AI trace alerts use builder_ai_query.
func (t AlertType) BuilderQueryType() qbtypes.QueryType {
	if t == AlertTypeAITraces {
		return qbtypes.QueryTypeBuilderAI
	}
	return qbtypes.QueryTypeBuilder
}

const (
	SchemaVersionV2Alpha1 = "v2alpha1"
)

// legacyRuleKeys are accepted from older clients but kept out of the schema; nothing reads them.
var legacyRuleKeys = []string{"source", "version"}

type RuleDataKind string

const (
	RuleDataKindJson RuleDataKind = "json"
)

// PostableRule is used to create alerting rule from HTTP api.
type PostableRule struct {
	AlertName   valuer.DisplayName `json:"alert" required:"true" description:"The display name of the alert rule."`
	AlertType   AlertType          `json:"alertType" required:"true" description:"The signal the rule evaluates: METRIC_BASED_ALERT, TRACES_BASED_ALERT, LOGS_BASED_ALERT, EXCEPTIONS_BASED_ALERT or AI_TRACES_BASED_ALERT."`
	Description string             `json:"description,omitempty" description:"A human readable description of what the rule monitors."`
	RuleType    RuleType           `json:"ruleType" required:"true" description:"The evaluation strategy: threshold_rule compares against thresholds, promql_rule evaluates a PromQL expression, anomaly_rule scores deviation from seasonal history. Defaults to threshold_rule for builder and clickhouse_sql queries and is forced to promql_rule for promql queries."`

	RuleCondition *RuleCondition    `json:"condition" required:"true" description:"The query to evaluate and the thresholds applied to its result."`
	Labels        map[string]string `json:"labels,omitempty" description:"Labels attached to every alert the rule fires. Keys match [a-zA-Z_.][a-zA-Z0-9_.]*. Values can include Go templates such as {{$service.name}} when the query groups by service.name. A label named after one the engine writes, such as severity or threshold.name, is ignored."`
	Annotations   map[string]string `json:"annotations,omitempty" description:"Free text attached to every alert, conventionally summary and description. Use {{$value}} and {{$threshold}} for the measured value and threshold. Reference query group keys directly, for example {{$service.name}} for service.name."`

	Disabled bool `json:"disabled" description:"Whether the rule is paused. A disabled rule is neither evaluated nor notifies. Defaults to false."`

	// legacyRuleKeys: stored and echoed as sent
	Source  string `json:"source,omitempty"`
	Version string `json:"version,omitempty"`

	Evaluation    *EvaluationEnvelope `json:"evaluation" required:"true" description:"The evaluation window, as a kind and spec."`
	SchemaVersion string              `json:"schemaVersion" required:"true" enum:"v2alpha1" description:"The rule payload schema."`

	NotificationSettings *NotificationSettings `json:"notificationSettings" required:"true" description:"Grouping, re-notification and routing behaviour."`
}

type NotificationSettings struct {
	GroupBy           []string            `json:"groupBy,omitzero" description:"Label names whose values group alerts into one notification, such as service.name."`
	Renotify          *Renotify           `json:"renotify,omitempty" description:"Whether and how often to re-send a notification for an alert that stays active."`
	UsePolicy         bool                `json:"usePolicy" description:"When true, alerts are routed by the organisation level notification policies instead of the channels named on the thresholds. Defaults to false."`
	NewGroupEvalDelay valuer.TextDuration `json:"newGroupEvalDelay,omitzero" description:"A grace period, as a Go duration such as 2m, during which a newly seen label group is excluded from evaluation. Applies to metric rules only; log and trace rules are never delayed. A group whose values are not yet known is evaluated immediately."`
}

type Renotify struct {
	Enabled          bool                `json:"enabled" description:"Whether an active alert is re-sent after interval elapses. When false an alert notifies once per firing."`
	ReNotifyInterval valuer.TextDuration `json:"interval,omitzero" description:"The time between repeat notifications, as a Go duration such as 4h. Must be positive when enabled is true."`
	AlertStates      []AlertState        `json:"alertStates,omitzero" description:"The alert states that are re-notified: firing, nodata or both."`
}

func (ns *NotificationSettings) GetAlertManagerNotificationConfig() alertmanagertypes.NotificationConfig {
	var renotifyInterval time.Duration
	var noDataRenotifyInterval time.Duration
	if ns.Renotify != nil && ns.Renotify.Enabled {
		if slices.Contains(ns.Renotify.AlertStates, StateNoData) {
			noDataRenotifyInterval = ns.Renotify.ReNotifyInterval.Duration()
		}
		if slices.Contains(ns.Renotify.AlertStates, StateFiring) {
			renotifyInterval = ns.Renotify.ReNotifyInterval.Duration()
		}
	} else {
		renotifyInterval = alertmanagertypes.NoRenotifyInterval //1 year for no renotify substitute
		noDataRenotifyInterval = alertmanagertypes.NoRenotifyInterval
	}
	return alertmanagertypes.NewNotificationConfig(ns.GroupBy, renotifyInterval, noDataRenotifyInterval, ns.UsePolicy)
}

// Channels returns all unique channel names referenced by the rule's thresholds.
func (r *PostableRule) Channels() []string {
	if r.RuleCondition == nil || r.RuleCondition.Thresholds == nil {
		return nil
	}
	threshold, err := r.RuleCondition.Thresholds.GetRuleThreshold()
	if err != nil {
		return nil
	}
	seen := make(map[string]struct{})
	var channels []string
	for _, receiver := range threshold.GetRuleReceivers() {
		for _, ch := range receiver.Channels {
			if _, ok := seen[ch]; !ok {
				seen[ch] = struct{}{}
				channels = append(channels, ch)
			}
		}
	}
	return channels
}

func (r *PostableRule) GetRuleRouteRequest(ruleID string) ([]*alertmanagertypes.PostableRoutePolicy, error) {
	threshold, err := r.RuleCondition.Thresholds.GetRuleThreshold()
	if err != nil {
		return nil, err
	}
	receivers := threshold.GetRuleReceivers()
	routeRequests := make([]*alertmanagertypes.PostableRoutePolicy, 0)
	for _, receiver := range receivers {
		expression := fmt.Sprintf(`%s == "%s" && %s == "%s"`, LabelThresholdName, receiver.Name, LabelRuleID, ruleID)
		routeRequests = append(routeRequests, &alertmanagertypes.PostableRoutePolicy{
			Expression:     expression,
			ExpressionKind: alertmanagertypes.RuleBasedExpression,
			Channels:       receiver.Channels,
			Name:           ruleID,
			Description:    fmt.Sprintf("Auto-generated route for rule %s", ruleID),
			Tags:           []string{"auto-generated", "rule-based"},
		})
	}
	return routeRequests, nil
}

func (r *PostableRule) GetInhibitRules(ruleID string) ([]config.InhibitRule, error) {
	threshold, err := r.RuleCondition.Thresholds.GetRuleThreshold()
	if err != nil {
		return nil, err
	}
	var groups []string
	if r.NotificationSettings != nil {
		for k := range r.NotificationSettings.GetAlertManagerNotificationConfig().NotificationGroup {
			groups = append(groups, string(k))
		}
	}
	receivers := threshold.GetRuleReceivers()
	var inhibitRules []config.InhibitRule
	for i := 0; i < len(receivers)-1; i++ {
		rule := config.InhibitRule{
			SourceMatchers: config.Matchers{
				{
					Name:  LabelThresholdName,
					Value: receivers[i].Name,
				},
				{
					Name:  LabelRuleID,
					Value: ruleID,
				},
			},
			TargetMatchers: config.Matchers{
				{
					Name:  LabelThresholdName,
					Value: receivers[i+1].Name,
				},
				{
					Name:  LabelRuleID,
					Value: ruleID,
				},
			},
			Equal: groups,
		}
		inhibitRules = append(inhibitRules, rule)
	}
	return inhibitRules, nil
}

func (ns *NotificationSettings) UnmarshalJSON(data []byte) error {
	type Alias NotificationSettings
	aux := &struct {
		*Alias
	}{
		Alias: (*Alias)(ns),
	}

	if err := json.Unmarshal(data, &aux); err != nil {
		return err
	}

	// Validate states after unmarshaling
	if ns.Renotify != nil {
		for _, state := range ns.Renotify.AlertStates {
			if state != StateFiring && state != StateNoData {
				return errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid alert state: %s", state)

			}
		}
	}
	return nil
}

// processRuleDefaults applies the default values
// for the rule options that are blank or unset.
func (r *PostableRule) processRuleDefaults() {
	if r.RuleCondition != nil && r.RuleCondition.CompositeQuery != nil {
		switch r.RuleCondition.CompositeQuery.QueryType {
		case QueryTypeBuilder, QueryTypeClickHouseSQL:
			if r.RuleType.IsZero() {
				r.RuleType = RuleTypeThreshold
			}
		case QueryTypePromQL:
			r.RuleType = RuleTypeProm
		}
	}
}

func (r *PostableRule) UnmarshalJSON(bytes []byte) error {
	type Alias PostableRule
	aux := (*Alias)(r)
	if err := json.Unmarshal(bytes, aux); err != nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to parse json: %v", err)
	}
	r.processRuleDefaults()
	return r.validate()
}

func NewPatchedPostableRule(stored []byte, patch []byte) (*PostableRule, error) {
	patched := new(PostableRule)
	if err := json.Unmarshal(stored, patched); err != nil {
		return nil, err
	}
	// a graph rule stored before selectedQueryName was required resolves it the way evaluation does
	if patched.RuleCondition.CompositeQuery == nil || patched.RuleCondition.CompositeQuery.PanelType == PanelTypeGraph {
		patched.RuleCondition.SelectedQuery = patched.RuleCondition.SelectedQueryName()
	}

	if err := patched.DecodeStrict(string(patch)); err != nil {
		return nil, err
	}

	return patched, nil
}

func (r *PostableRule) DecodeStrict(ruleStr string) error {
	err := json.Unmarshal([]byte(ruleStr), r)
	if err == nil {
		// the alias has no UnmarshalJSON, so a strict pass sees every key the rule has no field for
		type plainRule PostableRule
		return signozjsonschema.Unmarshal(strings.NewReader(ruleStr), new(plainRule), signozjsonschema.WithDisallowUnknownFields(true), signozjsonschema.WithUnknownFieldContext("alert rule"))
	}
	if errors.Ast(err, errors.TypeInvalidInput) {
		return err
	}
	// a syntax error is raised before any UnmarshalJSON runs, so it is the one untyped error
	return errors.NewInvalidInputf(errors.CodeInvalidInput, "failed to parse json: %v", err)
}

var _ jsonschema.Preparer = PostableRule{}

func (PostableRule) PrepareJSONSchema(schema *jsonschema.Schema) error {
	for _, key := range legacyRuleKeys {
		delete(schema.Properties, key)
	}
	return nil
}

func isValidLabelName(ln string) bool {
	if len(ln) == 0 {
		return false
	}
	for i, b := range ln {
		if !((b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || b == '_' || b == '.' || (b >= '0' && b <= '9' && i > 0)) { //nolint:staticcheck // QF1001: De Morgan form is less readable here
			return false
		}
	}
	return true
}

func isValidLabelValue(v string) bool {
	return utf8.ValidString(v)
}

// validate runs during UnmarshalJSON (read + write path).
// Preserves the original pre-existing checks only so that stored rules
// continue to load without errors.
// TODO(srikanthccv): remove this once v1 is deprecated and removed.
func (r *PostableRule) validate() error {
	var errs []error

	if r.RuleCondition == nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition: field is required")
	}

	for k, v := range r.Labels {
		if !isValidLabelName(k) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid label name: %s", k))
		}
		if !isValidLabelValue(v) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid label value: %s", v))
		}
	}

	for k := range r.Annotations {
		if !isValidLabelName(k) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid annotation name: %s", k))
		}
	}

	errs = append(errs, testTemplateParsing(r)...)

	if len(errs) > 0 {
		messages := make([]string, len(errs))
		for i, e := range errs {
			messages[i] = e.Error()
		}
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "alert rule definition is not valid").
			WithAdditional(messages...)
	}
	return nil
}

// Validate enforces all validation rules. For now, this is invoked on the write path
// (create, update, patch, test) before persisting. This is intentionally
// not called from UnmarshalJSON so that existing stored rules can always
// be loaded regardless of new validation rules.
func (r *PostableRule) Validate() error {
	var errs []error

	if r.AlertName.IsZero() {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "alert: field is required"))
	}

	if r.RuleCondition == nil {
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "condition: field is required")
	}

	if r.AlertType == "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "alertType: field is required"))
	} else {
		switch r.AlertType {
		case AlertTypeMetric, AlertTypeTraces, AlertTypeLogs, AlertTypeExceptions, AlertTypeAITraces:
		default:
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
				"alertType: unsupported value %q; must be one of %q, %q, %q, %q, %q",
				r.AlertType, AlertTypeMetric, AlertTypeTraces, AlertTypeLogs, AlertTypeExceptions, AlertTypeAITraces))
		}
	}

	if !r.RuleType.IsZero() {
		if err := r.RuleType.Validate(); err != nil {
			errs = append(errs, err)
		}
	}

	if r.RuleType == RuleTypeAnomaly && !r.RuleCondition.Seasonality.IsZero() {
		if err := r.RuleCondition.Seasonality.Validate(); err != nil {
			errs = append(errs, err)
		}
	}

	if r.RuleCondition.CompositeQuery == nil {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery: field is required"))
	} else {
		if err := r.RuleCondition.CompositeQuery.QueryType.Validate(); err != nil {
			errs = append(errs, err)
		}
		if err := r.RuleCondition.CompositeQuery.PanelType.Validate(); err != nil {
			errs = append(errs, err)
		} else {
			errs = append(errs, r.validateConditionForPanelType()...)
		}
		if len(r.RuleCondition.CompositeQuery.Queries) == 0 {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queries: must have at least one query"))
		} else {
			cq := &qbtypes.CompositeQuery{Queries: r.RuleCondition.CompositeQuery.Queries}
			if err := cq.Validate(qbtypes.GetValidationOptions(r.RuleCondition.CompositeQuery.PanelType.ToQBRequestType())...); err != nil {
				errs = append(errs, err)
			}
		}
	}

	if r.RuleCondition.RequireMinPoints && r.RuleCondition.RequiredNumPoints <= 0 {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"condition.requiredNumPoints: must be greater than 0 when requireMinPoints is enabled"))
	}

	errs = append(errs, r.validateSchemaVersion()...)

	for k, v := range r.Labels {
		if !isValidLabelName(k) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid label name: %s", k))
		}
		if !isValidLabelValue(v) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid label value: %s", v))
		}
	}

	for k := range r.Annotations {
		if !isValidLabelName(k) {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid annotation name: %s", k))
		}
	}

	errs = append(errs, testTemplateParsing(r)...)

	if len(errs) > 0 {
		messages := make([]string, len(errs))
		for i, e := range errs {
			messages[i] = e.Error()
		}
		return errors.NewInvalidInputf(errors.CodeInvalidInput, "alert rule is not valid").
			WithAdditional(messages...)
	}
	return nil
}

// validateConditionForPanelType checks the threshold kind matches and runs the
// checks of the panel: graph compares series, table rows and value one cell.
func (r *PostableRule) validateConditionForPanelType() []error {
	condition := r.RuleCondition
	panelType := condition.CompositeQuery.PanelType

	var errs []error
	if condition.Thresholds != nil && condition.Thresholds.Kind != panelType.ToThresholdKind() {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"condition.thresholds.kind: %q does not match panelType %q; must be %q",
			condition.Thresholds.Kind.StringValue(), panelType.StringValue(), panelType.ToThresholdKind().StringValue()))
	}

	switch panelType {
	case PanelTypeGraph:
		errs = append(errs, r.validateGraphCondition()...)
	case PanelTypeTable:
		errs = append(errs, r.validateScalarCondition()...)
		errs = append(errs, r.validateSelectedColumnName()...)
	case PanelTypeValue:
		errs = append(errs, r.validateScalarCondition()...)
		errs = append(errs, r.validateOneCellQuery()...)
	}
	return errs
}

func (r *PostableRule) validateGraphCondition() []error {
	condition := r.RuleCondition

	var errs []error
	if condition.SelectedQuery == "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedQueryName: field is required"))
	} else if len(condition.CompositeQuery.Queries) > 0 {
		found := false
		for _, query := range condition.CompositeQuery.Queries {
			if query.GetQueryName() == condition.SelectedQuery {
				found = true
				break
			}
		}
		if !found {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
				"condition.selectedQueryName: %q does not match any query in compositeQuery",
				condition.SelectedQuery))
		}
	}
	if condition.SelectedColumnName != "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedColumnName: table only; refused on panelType \"graph\""))
	}
	return errs
}

// validateScalarCondition refuses what only a series evaluation has.
func (r *PostableRule) validateScalarCondition() []error {
	condition := r.RuleCondition
	panelType := condition.CompositeQuery.PanelType.StringValue()

	var errs []error
	if condition.SelectedQuery != "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedQueryName: graph only; refused on panelType %q", panelType))
	}
	if condition.RequireMinPoints {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.requireMinPoints: graph only; a row is one point"))
	}
	if condition.CompositeQuery.QueryType == QueryTypePromQL {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queryType: promql is graph only"))
	}
	if r.RuleType == RuleTypeAnomaly {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "ruleType: anomaly_rule is graph only"))
	}
	return errs
}

// validateSelectedColumnName checks the name is set and is one column of the
// merged result. A ClickHouse column is known only when the query runs.
func (r *PostableRule) validateSelectedColumnName() []error {
	condition := r.RuleCondition
	name := condition.SelectedColumnName

	if name == "" {
		return []error{errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedColumnName: field is required on panelType \"table\"")}
	}
	if condition.CompositeQuery.QueryType == QueryTypeClickHouseSQL {
		return nil
	}

	matches := 0
	for _, column := range condition.CompositeQuery.DeriveResultColumns() {
		if column.Name == name {
			matches++
		}
	}
	if matches == 0 {
		return []error{errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedColumnName: %q does not match any column of the result", name)}
	}
	if matches > 1 {
		return []error{errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedColumnName: %q names %d columns of the result; alias the aggregations to tell them apart", name, matches)}
	}
	return nil
}

// validateOneCellQuery checks the result is one cell: one enabled query, no
// group column and one aggregation column, with no selectedColumnName to pick
// it. A ClickHouse result is checked when it runs.
func (r *PostableRule) validateOneCellQuery() []error {
	condition := r.RuleCondition

	var errs []error
	if condition.SelectedColumnName != "" {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.selectedColumnName: table only; refused on panelType \"value\""))
	}

	enabled := 0
	for _, query := range condition.CompositeQuery.Queries {
		if !query.IsDisabled() {
			enabled++
		}
	}
	if enabled != 1 {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queries: panelType \"value\" takes one enabled query, got %d", enabled))
	}

	var groups []string
	aggregations := 0
	for _, column := range condition.CompositeQuery.DeriveResultColumns() {
		if column.Type == qbtypes.ColumnTypeGroup {
			groups = append(groups, column.Name)
			continue
		}
		aggregations++
	}
	if len(groups) > 0 {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queries: the result is grouped by %s; panelType \"value\" takes one cell", strings.Join(groups, ", ")))
	}
	if aggregations > 1 {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "condition.compositeQuery.queries: the result has %d aggregation columns; panelType \"value\" takes one cell", aggregations))
	}
	return errs
}

func (r *PostableRule) validateSchemaVersion() []error {
	switch r.SchemaVersion {
	case SchemaVersionV2Alpha1:
		return r.validateV2Alpha1()
	default:
		return []error{errors.NewInvalidInputf(errors.CodeInvalidInput,
			"schemaVersion: unsupported value %q; must be %q",
			r.SchemaVersion, SchemaVersionV2Alpha1)}
	}
}

func (r *PostableRule) validateV2Alpha1() []error {
	var errs []error

	// Require v2alpha1-specific fields
	if r.RuleCondition.Thresholds == nil {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"condition.thresholds: field is required for schemaVersion %q", SchemaVersionV2Alpha1))
	} else if threshold, err := r.RuleCondition.Thresholds.GetRuleThreshold(); err == nil {
		if err := threshold.Validate(); err != nil {
			errs = append(errs, err)
		}
		if thresholds, ok := threshold.(BasicRuleThresholds); ok {
			if err := thresholds.validateUniqueNames(); err != nil {
				errs = append(errs, err)
			}
			if err := thresholds.validateRecoveryTargets(); err != nil {
				errs = append(errs, err)
			}
		}
	}

	if r.Evaluation == nil {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"evaluation: field is required for schemaVersion %q", SchemaVersionV2Alpha1))
	} else if evaluation, err := r.Evaluation.GetEvaluation(); err == nil {
		if err := evaluation.validateDurationText(); err != nil {
			errs = append(errs, err)
		}
	}
	if r.NotificationSettings == nil {
		errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
			"notificationSettings: field is required for schemaVersion %q", SchemaVersionV2Alpha1))
	} else {
		if r.NotificationSettings.Renotify != nil && r.NotificationSettings.Renotify.Enabled && !r.NotificationSettings.Renotify.ReNotifyInterval.IsPositive() {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput,
				"notificationSettings.renotify.interval: must be a positive duration when renotify is enabled"))
		}
		if r.NotificationSettings.Renotify != nil {
			if err := validateDurationText("notificationSettings.renotify.interval", r.NotificationSettings.Renotify.ReNotifyInterval); err != nil {
				errs = append(errs, err)
			}
		}
	}

	return errs
}

// validateDurationText rejects a bare number, which decodes as nanoseconds.
func validateDurationText(field string, duration valuer.TextDuration) error {
	if duration.IsZero() || duration.HasText() {
		return nil
	}
	return errors.NewInvalidInputf(errors.CodeInvalidInput, "%s: must be a duration string such as \"5m\"", field)
}

func testTemplateParsing(rl *PostableRule) (errs []error) {
	if rl.AlertName.IsZero() {
		// Not an alerting rule.
		return errs
	}

	// Trying to parse templates.
	tmplData := AlertTemplateData(make(map[string]string), "0", "0")
	defs := "{{$labels := .Labels}}{{$value := .Value}}{{$threshold := .Threshold}}"
	parseTest := func(text string) error {
		tmpl := NewTemplateExpander(
			context.TODO(),
			defs+text,
			"__alert_"+rl.AlertName.StringValue(),
			tmplData,
			nil,
		)
		return tmpl.ParseTest()
	}

	// Parsing Labels.
	for _, val := range rl.Labels {
		err := parseTest(val)
		if err != nil {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "template parsing error: %s", err.Error()))
		}
	}

	// Parsing Annotations.
	for _, val := range rl.Annotations {
		err := parseTest(val)
		if err != nil {
			errs = append(errs, errors.NewInvalidInputf(errors.CodeInvalidInput, "template parsing error: %s", err.Error()))
		}
	}

	return errs
}

// GettableRules has info for all stored rules.
type GettableTestRule struct {
	AlertCount int    `json:"alertCount" description:"The number of alerts the test notification produced. Counts every evaluated series, including those that did not cross the threshold."`
	Message    string `json:"message" description:"A human readable summary of the test evaluation."`
}

type GettableRules struct {
	Rules []*GettableRule `json:"rules" description:"The rules."`
}

// GettableRule has info for an alerting rules.
type GettableRule struct {
	Id    string     `json:"id" required:"true" description:"The unique identifier of the rule."`
	State AlertState `json:"state" required:"true" description:"The current evaluation state: inactive, pending, recovering, firing, nodata or disabled."`
	PostableRule
	CreatedAt time.Time `json:"createAt" required:"true" description:"When the rule was created, in RFC 3339 format."`
	CreatedBy *string   `json:"createBy" nullable:"true" description:"The identifier of the user who created the rule."`
	UpdatedAt time.Time `json:"updateAt" required:"true" description:"When the rule was last updated, in RFC 3339 format."`
	UpdatedBy *string   `json:"updateBy" nullable:"true" description:"The identifier of the user who last updated the rule."`
}

// Rule is the v2 API read model for an alerting rule. It aligns audit fields
// with the canonical types.TimeAuditable / types.UserAuditable shape used by
// PlannedMaintenance and other entities. v1 handlers keep serializing
// GettableRule directly for back-compat with existing SDK / Terraform clients.
type Rule struct {
	Id    string     `json:"id" required:"true" description:"The unique identifier of the rule."`
	State AlertState `json:"state" required:"true" description:"The current evaluation state: inactive, pending, recovering, firing, nodata or disabled."`
	PostableRule
	types.TimeAuditable
	types.UserAuditable
}

func NewRule(g *GettableRule) *Rule {
	r := &Rule{
		Id:           g.Id,
		State:        g.State,
		PostableRule: g.PostableRule,
	}
	r.CreatedAt = g.CreatedAt
	r.UpdatedAt = g.UpdatedAt
	if g.CreatedBy != nil {
		r.CreatedBy = *g.CreatedBy
	}
	if g.UpdatedBy != nil {
		r.UpdatedBy = *g.UpdatedBy
	}
	return r
}
