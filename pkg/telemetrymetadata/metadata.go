package telemetrymetadata

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/huandu/go-sqlbuilder"
	"golang.org/x/exp/maps"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/semconv"
	"github.com/SigNoz/signoz/pkg/telemetryschema/audittelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/metertelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/metricstelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/ctxtypes"
	"github.com/SigNoz/signoz/pkg/types/featuretypes"
	"github.com/SigNoz/signoz/pkg/types/instrumentationtypes"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

var (
	ErrFailedToGetTracesKeys    = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get traces keys")
	ErrFailedToGetLogsKeys      = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get logs keys")
	ErrFailedToGetAuditKeys     = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get audit keys")
	ErrFailedToGetAuditValues   = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get audit values")
	ErrFailedToGetTblStatement  = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get tbl statement")
	ErrFailedToGetMetricsKeys   = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get metrics keys")
	ErrFailedToGetMeterKeys     = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get meter keys")
	ErrFailedToGetMeterValues   = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get meter values")
	ErrFailedToGetRelatedValues = errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to get related values")
)

type telemetryMetaStore struct {
	logger                         *slog.Logger
	telemetrystore                 telemetrystore.TelemetryStore
	tracesDBName                   string
	tracesFieldsTblName            string
	spanAttributesKeysTblName      string
	indexV3TblName                 string
	metricsDBName                  string
	metricsFieldsTblName           string
	meterDBName                    string
	meterFieldsTblName             string
	logsDBName                     string
	logsFieldsTblName              string
	logAttributeKeysTblName        string
	logResourceKeysTblName         string
	logsV2TblName                  string
	auditDBName                    string
	auditLogsTblName               string
	auditLogsResourceTblName       string
	relatedMetadataDBName          string
	relatedMetadataTblName         string
	columnEvolutionMetadataTblName string

	storage            qbtypes.Storage
	fl                 flagger.Flagger
	jsonColumnMetadata map[telemetrytypes.Signal]map[telemetrytypes.FieldContext]telemetrytypes.JSONColumnMetadata
}

func NewTelemetryMetaStore(
	settings factory.ProviderSettings,
	telemetrystore telemetrystore.TelemetryStore,
	fl flagger.Flagger,
) telemetrytypes.MetadataStore {
	metadataSettings := factory.NewScopedProviderSettings(settings, "github.com/SigNoz/signoz/pkg/telemetrymetadata")

	t := &telemetryMetaStore{
		logger:                         metadataSettings.Logger(),
		telemetrystore:                 telemetrystore,
		tracesDBName:                   tracestelemetryschema.DBName,
		tracesFieldsTblName:            tracestelemetryschema.TagAttributesV2TableName,
		spanAttributesKeysTblName:      tracestelemetryschema.SpanAttributesKeysTblName,
		indexV3TblName:                 tracestelemetryschema.SpanIndexV3TableName,
		metricsDBName:                  metricstelemetryschema.DBName,
		metricsFieldsTblName:           metricstelemetryschema.AttributesMetadataTableName,
		meterDBName:                    metertelemetryschema.DBName,
		meterFieldsTblName:             metertelemetryschema.SamplesAgg1dTableName,
		logsDBName:                     logstelemetryschema.DBName,
		logsV2TblName:                  logstelemetryschema.LogsV2TableName,
		logsFieldsTblName:              logstelemetryschema.TagAttributesV2TableName,
		logAttributeKeysTblName:        logstelemetryschema.LogAttributeKeysTblName,
		logResourceKeysTblName:         logstelemetryschema.LogResourceKeysTblName,
		auditDBName:                    audittelemetryschema.DBName,
		auditLogsTblName:               audittelemetryschema.AuditLogsTableName,
		auditLogsResourceTblName:       audittelemetryschema.LogsResourceTableName,
		relatedMetadataDBName:          DBName,
		relatedMetadataTblName:         AttributesMetadataTableName,
		columnEvolutionMetadataTblName: ColumnEvolutionMetadataTableName,
		jsonColumnMetadata: map[telemetrytypes.Signal]map[telemetrytypes.FieldContext]telemetrytypes.JSONColumnMetadata{
			telemetrytypes.SignalLogs: {
				telemetrytypes.FieldContextBody: telemetrytypes.JSONColumnMetadata{
					BaseColumn:     logstelemetryschema.LogsV2BodyV2Column,
					PromotedColumn: logstelemetryschema.LogsV2BodyPromotedColumn,
				},
			},
		},
		fl:      fl,
		storage: NewStorage(),
	}

	return t
}

// GetMaterializedKeys sets each key's Indexes to the skip indexes built on its column alone.
func (t *telemetryMetaStore) GetMaterializedKeys(ctx context.Context, signal telemetrytypes.Signal) ([]*telemetrytypes.TelemetryFieldKey, error) {
	var keys []*telemetrytypes.TelemetryFieldKey
	var dbName, localTableName string
	var err error
	switch signal {
	case telemetrytypes.SignalTraces:
		keys, err = t.tracesTblStatementToFieldKeys(ctx)
		dbName, localTableName = t.tracesDBName, tracestelemetryschema.SpanIndexV3LocalTableName
	case telemetrytypes.SignalLogs:
		keys, err = t.logsTblStatementToFieldKeys(ctx)
		dbName, localTableName = t.logsDBName, logstelemetryschema.LogsV2LocalTableName
	default:
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "materialized keys are not supported for signal %s", signal.StringValue())
	}
	if err != nil {
		return nil, err
	}

	indexes, err := t.listColumnSkipIndexes(ctx, signal, dbName, localTableName)
	if err != nil {
		return nil, err
	}
	for _, key := range keys {
		for _, index := range indexes[strings.Trim(telemetrytypes.FieldKeyToMaterializedColumnName(key), "`")] {
			index.Name = key.Name
			index.FieldContext = key.FieldContext
			index.FieldDataType = key.FieldDataType
			key.Indexes = append(key.Indexes, index)
		}
	}

	return keys, nil
}

// listColumnSkipIndexes keys each index by its expression with one pair of
// quoting backticks removed, so only an index on a single column matches a
// column name.
func (t *telemetryMetaStore) listColumnSkipIndexes(ctx context.Context, signal telemetrytypes.Signal, dbName, localTableName string) (map[string][]telemetrytypes.TelemetryFieldKeySkipIndex, error) {
	ctx = withTelemetryContext(ctx, signal, "listColumnSkipIndexes")
	sb := sqlbuilder.Select("name", "type_full", "expr", "granularity").From(SkipIndexTableName)
	sb.Where(sb.Equal("database", dbName), sb.Equal("table", localTableName))
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to load skip indexes of %s.%s", dbName, localTableName)
	}
	defer rows.Close()

	indexes := map[string][]telemetrytypes.TelemetryFieldKeySkipIndex{}
	for rows.Next() {
		var name, typeFull, expr string
		var granularity uint64
		if err := rows.Scan(&name, &typeFull, &expr, &granularity); err != nil {
			return nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to scan skip index")
		}
		column := strings.TrimSuffix(strings.TrimPrefix(expr, "`"), "`")
		indexes[column] = append(indexes[column], telemetrytypes.TelemetryFieldKeySkipIndex{
			BaseColumn:      column,
			IndexName:       name,
			IndexType:       typeFull,
			IndexExpression: expr,
			Granularity:     int(granularity),
		})
	}

	return indexes, rows.Err()
}

// tracesTblStatementToFieldKeys returns materialised attribute/resource/scope keys from the traces table.
func (t *telemetryMetaStore) tracesTblStatementToFieldKeys(ctx context.Context) ([]*telemetrytypes.TelemetryFieldKey, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalTraces.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "tracesTblStatementToFieldKeys",
	})
	query := fmt.Sprintf("SHOW CREATE TABLE %s.%s", t.tracesDBName, t.indexV3TblName)
	statements := []telemetrytypes.ShowCreateTableStatement{}
	err := t.telemetrystore.ClickhouseDB().Select(ctx, &statements, query)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTblStatement.Error())
	}

	materialisedKeys, err := ExtractFieldKeysFromTblStatement(statements[0].Statement)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTracesKeys.Error())
	}

	for idx := range materialisedKeys {
		materialisedKeys[idx].Signal = telemetrytypes.SignalTraces
	}

	return materialisedKeys, nil
}

// getTracesKeys returns the keys from the spans that match the field selection criteria.
func (t *telemetryMetaStore) getTracesKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalTraces.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getTracesKeys",
	})

	if len(fieldKeySelectors) == 0 {
		return nil, true, nil
	}

	// pre-fetch the materialised keys from the traces table
	matKeys, err := t.tracesTblStatementToFieldKeys(ctx)
	if err != nil {
		return nil, false, err
	}
	mapOfKeys := make(map[string]*telemetrytypes.TelemetryFieldKey)
	for _, key := range matKeys {
		mapOfKeys[key.Name+";"+key.FieldContext.StringValue()+";"+key.FieldDataType.StringValue()] = key
	}

	sb := sqlbuilder.Select(
		"tagKey AS tag_key",
		"tagType AS tag_type",
		"dataType AS tag_data_type",
		`CASE
			// WHEN tagType = 'spanfield' THEN 1
			WHEN tagType = 'resource' THEN 2
			WHEN tagType = 'scope' THEN 3
			WHEN tagType = 'tag' THEN 4
			ELSE 5
		END as priority`,
	).From(t.tracesDBName + "." + t.spanAttributesKeysTblName)
	var limit int

	conds := []string{}
	for _, fieldKeySelector := range fieldKeySelectors {

		// TODO(srikanthccv): support time filtering for span attribute keys
		// if fieldKeySelector.StartUnixMilli != 0 {
		// 	conds = append(conds, sb.GE("unix_milli", fieldKeySelector.StartUnixMilli))
		// }
		// if fieldKeySelector.EndUnixMilli != 0 {
		// 	conds = append(conds, sb.LE("unix_milli", fieldKeySelector.EndUnixMilli))
		// }

		// key part of the selector
		fieldKeyConds := []string{}
		if fieldKeySelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			fieldKeyConds = append(fieldKeyConds, sb.E("tagKey", fieldKeySelector.Name))
		} else {
			fieldKeyConds = append(fieldKeyConds, sb.ILike("tagKey", "%"+clickhousesql.LikePattern(fieldKeySelector.Name)+"%"))
		}

		// now look at the field context
		// we don't write most of intrinsic fields to keys table
		// for this reason we don't want to apply tagType if the field context
		// is not attribute, resource attribute or scope
		switch fieldKeySelector.FieldContext {
		case telemetrytypes.FieldContextAttribute, telemetrytypes.FieldContextResource, telemetrytypes.FieldContextScope:
			fieldKeyConds = append(fieldKeyConds, sb.E("tagType", fieldKeySelector.FieldContext.TagType()))
		}

		// now look at the field data type
		if fieldKeySelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
			fieldKeyConds = append(fieldKeyConds, sb.E("dataType", fieldKeySelector.FieldDataType.TagDataType()))
		}

		conds = append(conds, sb.And(fieldKeyConds...))
		limit += fieldKeySelector.Limit
	}
	// the span_attribute_keys has historically pushed the top level column as attributes
	sb.Where(sb.Or(conds...)).Where("isColumn = false")
	sb.GroupBy("tagKey", "tagType", "dataType")
	if limit == 0 {
		limit = 1000
	}

	mainSb := sqlbuilder.Select("tag_key", "tag_type", "tag_data_type", "max(priority) as priority")
	mainSb.From(mainSb.BuilderAs(sb, "sub_query"))
	mainSb.GroupBy("tag_key", "tag_type", "tag_data_type")
	mainSb.OrderBy("priority")
	// query one extra to check if we hit the limit
	mainSb.Limit(limit + 1)

	query, args := mainSb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTracesKeys.Error())
	}
	defer rows.Close()
	keys := []*telemetrytypes.TelemetryFieldKey{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		// reached the limit, we know there are more results
		if rowCount > limit {
			break
		}

		var name string
		var fieldContext telemetrytypes.FieldContext
		var fieldDataType telemetrytypes.FieldDataType
		var priority uint8
		err = rows.Scan(&name, &fieldContext, &fieldDataType, &priority)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTracesKeys.Error())
		}
		key, ok := mapOfKeys[name+";"+fieldContext.StringValue()+";"+fieldDataType.StringValue()]

		// if there is no materialised column, create a key with the field context and data type
		if !ok {
			key = &telemetrytypes.TelemetryFieldKey{
				Name:          name,
				Signal:        telemetrytypes.SignalTraces,
				FieldContext:  fieldContext,
				FieldDataType: fieldDataType,
			}
		}

		keys = append(keys, key)
		mapOfKeys[name+";"+fieldContext.StringValue()+";"+fieldDataType.StringValue()] = key
	}

	if rows.Err() != nil {
		return nil, false, errors.Wrap(rows.Err(), errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTracesKeys.Error())
	}

	// hit the limit? (only counting DB results)
	complete := rowCount <= limit

	// Add the matching static fields: the span scope selectors, the intrinsic
	// columns and the calculated columns. These don't count towards the limit
	staticFields := maps.Values(tracestelemetryschema.SpanSearchScopeFields)
	staticFields = append(staticFields, maps.Values(tracestelemetryschema.IntrinsicFields)...)
	staticFields = append(staticFields, maps.Values(tracestelemetryschema.CalculatedFields)...)

	for _, field := range staticFields {
		if !staticFieldMatchesAny(field, fieldKeySelectors) {
			continue
		}
		if _, added := mapOfKeys[field.Name+";"+field.FieldContext.StringValue()+";"+field.FieldDataType.StringValue()]; added {
			continue
		}
		keys = append(keys, &field)
	}

	if err = t.updateColumnEvolutionMetadataForKeys(ctx, keys); err != nil {
		return nil, false, err
	}

	return keys, complete, nil
}

// logsTblStatementToFieldKeys returns materialised attribute/resource/scope keys from the logs table.
func (t *telemetryMetaStore) logsTblStatementToFieldKeys(ctx context.Context) ([]*telemetrytypes.TelemetryFieldKey, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalLogs.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "logsTblStatementToFieldKeys",
	})
	query := fmt.Sprintf("SHOW CREATE TABLE %s.%s", t.logsDBName, t.logsV2TblName)
	statements := []telemetrytypes.ShowCreateTableStatement{}
	err := t.telemetrystore.ClickhouseDB().Select(ctx, &statements, query)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetTblStatement.Error())
	}

	materialisedKeys, err := ExtractFieldKeysFromTblStatement(statements[0].Statement)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
	}

	for idx := range materialisedKeys {
		materialisedKeys[idx].Signal = telemetrytypes.SignalLogs
	}

	return materialisedKeys, nil
}

// getLogsKeys returns the keys from the spans that match the field selection criteria.
func (t *telemetryMetaStore) getLogsKeys(ctx context.Context, orgID valuer.UUID, fieldKeySelectors []*telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalLogs.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getLogsKeys",
	})

	if len(fieldKeySelectors) == 0 {
		return nil, true, nil
	}

	// pre-fetch the materialised keys from the logs table
	matKeys, err := t.logsTblStatementToFieldKeys(ctx)
	if err != nil {
		return nil, false, err
	}
	mapOfKeys := make(map[string]*telemetrytypes.TelemetryFieldKey)
	for _, key := range matKeys {
		mapOfKeys[key.Name+";"+key.FieldContext.StringValue()+";"+key.FieldDataType.StringValue()] = key
	}

	// queries for both attribute and resource keys tables
	var queries []string
	var allArgs []any

	// tables to query based on field selectors
	queryAttributeTable := false
	queryResourceTable := false
	queryBodyTable := false

	for _, selector := range fieldKeySelectors {
		if selector.FieldContext == telemetrytypes.FieldContextUnspecified {
			// unspecified context, query all tables
			queryAttributeTable = true
			queryResourceTable = true
			queryBodyTable = true
			break
		} else if selector.FieldContext == telemetrytypes.FieldContextAttribute {
			queryAttributeTable = true
		} else if selector.FieldContext == telemetrytypes.FieldContextResource {
			queryResourceTable = true
		} else if selector.FieldContext == telemetrytypes.FieldContextBody {
			queryBodyTable = true
		}
	}

	// body keys are gated behind the feature flag
	queryBodyTable = queryBodyTable && t.fl.BooleanOrEmpty(ctx, flagger.FeatureUseJSONBody, featuretypes.NewFlaggerEvaluationContext(orgID))

	// requestedFieldKeySelectors is the set of names the user explicitly asked for.
	// Used to ensure a name that is both a parent path AND a directly requested field still surfaces
	// in the result keys (e.g. "a.b[].c" is a parent of "a.b[].c[].d" but also a queried field).
	mapOfRequestedSelectors := make(map[string]bool)
	for _, sel := range fieldKeySelectors {
		if sel.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			mapOfRequestedSelectors[sel.Name] = true
		}
	}

	// pre-compute parent array path names from body selectors for JSON plan building;
	// these will be fetched as a separate UNION arm filtered to ArrayJSON/ArrayDynamic only.
	parentPaths := make(map[string]bool)
	if queryBodyTable {
		for _, sel := range fieldKeySelectors {
			if sel.FieldContext != telemetrytypes.FieldContextBody &&
				sel.FieldContext != telemetrytypes.FieldContextUnspecified {
				continue
			}
			key := &telemetrytypes.TelemetryFieldKey{
				Name:         sel.Name,
				Signal:       telemetrytypes.SignalLogs,
				FieldContext: telemetrytypes.FieldContextBody,
			}
			if !key.KeyNameContainsArray() {
				continue
			}
			for _, parent := range key.ArrayParentPaths() {
				parentPaths[parent] = true
			}
		}
	}

	// attribute and resource tables share identical schema (name/datatype columns, lower-cased select,
	// TagDataType encoding) — only the table name and field context differ.
	addTagTableQuery := func(tblName string, fieldContext telemetrytypes.FieldContext) {
		sb := sqlbuilder.Select(
			"name AS tag_key",
			fmt.Sprintf("'%s' AS tag_type", fieldContext.TagType()),
			"lower(datatype) AS tag_data_type", // logs had historical mixed-case data
			fmt.Sprintf("%d AS priority", getPriorityForContext(fieldContext)),
		).From(tblName)

		conds := []string{}
		for _, sel := range fieldKeySelectors {
			// Include this selector if:
			// 1. It has unspecified context (matches all tables)
			// 2. Its context matches the current table's context
			if sel.FieldContext != telemetrytypes.FieldContextUnspecified && sel.FieldContext != fieldContext {
				continue
			}
			fieldKeyConds := []string{}
			if sel.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
				fieldKeyConds = append(fieldKeyConds, sb.E("name", sel.Name))
			} else {
				fieldKeyConds = append(fieldKeyConds, sb.ILike("name", "%"+clickhousesql.LikePattern(sel.Name)+"%"))
			}
			if sel.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
				fieldKeyConds = append(fieldKeyConds, sb.E("datatype", sel.FieldDataType.TagDataType()))
			}
			if len(fieldKeyConds) > 0 {
				conds = append(conds, sb.And(fieldKeyConds...))
			}
		}
		if len(conds) > 0 {
			sb.Where(sb.Or(conds...))
		}
		sb.GroupBy("name", "datatype")
		query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
		queries = append(queries, query)
		allArgs = append(allArgs, args...)
	}

	if queryAttributeTable {
		addTagTableQuery(t.logsDBName+"."+t.logAttributeKeysTblName, telemetrytypes.FieldContextAttribute)
	}
	if queryResourceTable {
		addTagTableQuery(t.logsDBName+"."+t.logResourceKeysTblName, telemetrytypes.FieldContextResource)
	}

	// body context uses a different table/schema (field_name, field_data_type) and requires
	// signal+context base filters. It also fetches parent array container types (ArrayJSON/ArrayDynamic)
	// needed for JSON access plan building.
	if queryBodyTable {
		sb := sqlbuilder.Select(
			"field_name AS tag_key",
			fmt.Sprintf("'%s' AS tag_type", telemetrytypes.FieldContextBody.TagType()),
			"field_data_type AS tag_data_type",
			fmt.Sprintf("%d AS priority", getPriorityForContext(telemetrytypes.FieldContextBody)),
		).From(fmt.Sprintf("%s.%s", DBName, FieldKeysTable))

		sb.Where(sb.E("signal", telemetrytypes.SignalLogs.StringValue()))
		sb.Where(sb.E("field_context", telemetrytypes.FieldContextBody.StringValue()))

		branches := []string{}
		for _, sel := range fieldKeySelectors {
			if sel.FieldContext != telemetrytypes.FieldContextUnspecified && sel.FieldContext != telemetrytypes.FieldContextBody {
				continue
			}
			fieldKeyConds := []string{}
			if sel.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
				fieldKeyConds = append(fieldKeyConds, sb.E("field_name", sel.Name))
			} else {
				fieldKeyConds = append(fieldKeyConds, sb.ILike("field_name", "%"+clickhousesql.LikePattern(sel.Name)+"%"))
			}
			if sel.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
				fieldKeyConds = append(fieldKeyConds, sb.E("field_data_type", sel.FieldDataType.StringValue()))
			}
			if len(fieldKeyConds) > 0 {
				branches = append(branches, sb.And(fieldKeyConds...))
			}
		}
		if len(parentPaths) > 0 {
			names := make([]any, 0, len(parentPaths))
			for n := range parentPaths {
				names = append(names, n)
			}
			branches = append(branches, sb.And(
				sb.In("field_name", names...),
				sb.In("field_data_type",
					telemetrytypes.FieldDataTypeArrayDynamic.StringValue(),
					telemetrytypes.FieldDataTypeArrayJSON.StringValue(),
				),
			))
		}
		if len(branches) > 0 {
			sb.Where(sb.Or(branches...))
		}
		sb.GroupBy("field_name", "field_data_type")
		query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
		queries = append(queries, query)
		allArgs = append(allArgs, args...)
	}

	var limit int
	for _, fieldKeySelector := range fieldKeySelectors {
		limit += fieldKeySelector.Limit
	}
	if limit == 0 {
		limit = 1000
	}

	keys := []*telemetrytypes.TelemetryFieldKey{}
	parentTypes := make(map[string][]telemetrytypes.FieldDataType)
	rowCount := 0

	// the log and scope contexts have no keys table; they are served by the
	// static fields appended below
	if len(queries) > 0 {
		// Combine queries with UNION ALL
		mainQuery := fmt.Sprintf(`
		SELECT tag_key, tag_type, tag_data_type, max(priority) as priority
		FROM (
			%s
		) AS combined_results
		GROUP BY tag_key, tag_type, tag_data_type
		ORDER BY priority
		LIMIT %d
	`, strings.Join(queries, " UNION ALL "), limit+1)

		rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, mainQuery, allArgs...)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
		}
		defer rows.Close()

		for rows.Next() {
			rowCount++
			// reached the limit, we know there are more results
			if rowCount > limit {
				break
			}

			var name string
			var fieldContext telemetrytypes.FieldContext
			var fieldDataType telemetrytypes.FieldDataType
			var priority uint8
			err = rows.Scan(&name, &fieldContext, &fieldDataType, &priority)
			if err != nil {
				return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
			}

			// ArrayJSON/ArrayDynamic body rows for parent paths are needed by the JSON access plan
			// builder (enrichJSONKeys). Always record them in parentTypes. Only skip adding to keys
			// if the user did not also directly request this name — a field like "education" can be
			// both a parent of "education[].name" and an explicitly queried field in its own right.
			switch fieldDataType {
			case telemetrytypes.FieldDataTypeArrayJSON, telemetrytypes.FieldDataTypeArrayDynamic:
				if fieldContext == telemetrytypes.FieldContextBody && parentPaths[name] {
					parentTypes[name] = append(parentTypes[name], fieldDataType)
					if !mapOfRequestedSelectors[name] {
						continue // skip; don't register the key.
					}
				}
			}

			key, ok := mapOfKeys[name+";"+fieldContext.StringValue()+";"+fieldDataType.StringValue()]

			// if there is no materialised column, create a key with the field context and data type
			if !ok {
				key = &telemetrytypes.TelemetryFieldKey{
					Name:          name,
					Signal:        telemetrytypes.SignalLogs,
					FieldContext:  fieldContext,
					FieldDataType: fieldDataType,
				}
			}

			keys = append(keys, key)
			mapOfKeys[name+";"+fieldContext.StringValue()+";"+fieldDataType.StringValue()] = key
		}

		if rows.Err() != nil {
			return nil, false, errors.Wrap(rows.Err(), errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
		}
	}

	// hit the limit? (only counting DB results)
	complete := rowCount <= limit

	// Add the matching intrinsic columns. These don't count towards the limit
	for _, field := range maps.Values(logstelemetryschema.IntrinsicFields) {
		if !staticFieldMatchesAny(field, fieldKeySelectors) {
			continue
		}
		if _, added := mapOfKeys[field.Name+";"+field.FieldContext.StringValue()+";"+field.FieldDataType.StringValue()]; added {
			continue
		}
		keys = append(keys, &field)
	}

	// enrich body keys with promoted paths, indexes, and JSON access plans
	if t.fl.BooleanOrEmpty(ctx, flagger.FeatureUseJSONBody, featuretypes.NewFlaggerEvaluationContext(orgID)) {
		if err := t.enrichJSONKeys(ctx, fieldKeySelectors, keys, parentTypes); err != nil {
			return nil, false, err
		}
	}

	if err := t.updateColumnEvolutionMetadataForKeys(ctx, keys); err != nil {
		return nil, false, err
	}

	return keys, complete, nil
}

func getPriorityForContext(ctx telemetrytypes.FieldContext) int {
	switch ctx {
	case telemetrytypes.FieldContextLog:
		return 1
	case telemetrytypes.FieldContextResource:
		return 2
	case telemetrytypes.FieldContextScope:
		return 3
	case telemetrytypes.FieldContextAttribute:
		return 4
	default:
		return 5
	}
}

// getMetricsKeys returns the keys from the metrics that match the field selection criteria.
func (t *telemetryMetaStore) getMetricsKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getMetricsKeys",
	})
	if len(fieldKeySelectors) == 0 {
		return nil, true, nil
	}

	sb := sqlbuilder.
		Select("attr_name as name", "attr_type as field_context", "attr_datatype as field_data_type", `
			CASE
				WHEN attr_type = 'resource' THEN 1
				WHEN attr_type = 'scope' THEN 2
				WHEN attr_type = 'point' THEN 3
				ELSE 4
			END as priority`).
		From(t.metricsDBName + "." + t.metricsFieldsTblName)

	var limit int

	conds := []string{}
	for _, fieldKeySelector := range fieldKeySelectors {
		fieldConds := []string{}
		if fieldKeySelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			fieldConds = append(fieldConds, sb.E("attr_name", fieldKeySelector.Name))
		} else {
			fieldConds = append(fieldConds, sb.ILike("attr_name", "%"+clickhousesql.LikePattern(fieldKeySelector.Name)+"%"))
		}
		fieldConds = append(fieldConds, sb.NotLike("attr_name", "\\_\\_%"))

		// note: type and datatype do not have much significance in metrics

		// if fieldKeySelector.FieldContext != telemetrytypes.FieldContextUnspecified {
		// 	fieldConds = append(fieldConds, sb.E("attr_type", fieldKeySelector.FieldContext.TagType()))
		// }

		// if fieldKeySelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
		// 	fieldConds = append(fieldConds, sb.E("attr_datatype", fieldKeySelector.FieldDataType.TagDataType()))
		// }

		if fieldKeySelector.MetricContext != nil {
			if fieldKeySelector.MetricContext.MetricName != "" {
				fieldConds = append(fieldConds, sb.E("metric_name", fieldKeySelector.MetricContext.MetricName))
			}
			if fieldKeySelector.MetricContext.MetricNamespace != "" {
				fieldConds = append(fieldConds, sb.Like("metric_name", clickhousesql.LikePattern(fieldKeySelector.MetricContext.MetricNamespace)+"%"))
			}
		}

		conds = append(conds, sb.And(fieldConds...))
		limit += fieldKeySelector.Limit
	}
	sb.Where(sb.Or(conds...))
	sb.GroupBy("name", "field_context", "field_data_type")

	if limit == 0 {
		limit = 1000
	}

	mainSb := sqlbuilder.Select("name", "field_context", "field_data_type", "max(priority) as priority")
	mainSb.From(mainSb.BuilderAs(sb, "sub_query"))
	mainSb.GroupBy("name", "field_context", "field_data_type")
	mainSb.OrderBy("priority")
	// query one extra to check if we hit the limit
	mainSb.Limit(limit + 1)

	query, args := mainSb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
	}
	defer rows.Close()

	keys := []*telemetrytypes.TelemetryFieldKey{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		// reached the limit, we know there are more results
		if rowCount > limit {
			break
		}

		var name string
		var fieldContext telemetrytypes.FieldContext
		var fieldDataType telemetrytypes.FieldDataType
		var priority uint8
		err = rows.Scan(&name, &fieldContext, &fieldDataType, &priority)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
		}
		keys = append(keys, &telemetrytypes.TelemetryFieldKey{
			Name:          name,
			Signal:        telemetrytypes.SignalMetrics,
			FieldContext:  fieldContext,
			FieldDataType: fieldDataType,
		})
	}

	if rows.Err() != nil {
		return nil, false, errors.Wrap(rows.Err(), errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
	}

	// hit the limit?
	complete := rowCount <= limit

	return keys, complete, nil
}

// getMeterKeys returns the keys from the meter metrics that match the field selection criteria.
func (t *telemetryMetaStore) getMeterSourceMetricKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getMeterSourceMetricKeys",
	})

	if len(fieldKeySelectors) == 0 {
		return nil, true, nil
	}

	sb := sqlbuilder.Select("DISTINCT arrayJoin(JSONExtractKeys(labels)) as attr_name").From(t.meterDBName + "." + t.meterFieldsTblName)
	conds := []string{}
	var limit int
	for _, fieldKeySelector := range fieldKeySelectors {
		fieldConds := []string{}
		if fieldKeySelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			fieldConds = append(fieldConds, sb.E("attr_name", fieldKeySelector.Name))
		} else {
			fieldConds = append(fieldConds, sb.Like("attr_name", "%"+fieldKeySelector.Name+"%"))
		}
		fieldConds = append(fieldConds, sb.NotLike("attr_name", "\\_\\_%"))

		if fieldKeySelector.MetricContext != nil {
			if fieldKeySelector.MetricContext.MetricName != "" {
				fieldConds = append(fieldConds, sb.E("metric_name", fieldKeySelector.MetricContext.MetricName))
			}
			if fieldKeySelector.MetricContext.MetricNamespace != "" {
				fieldConds = append(fieldConds, sb.Like("metric_name", clickhousesql.LikePattern(fieldKeySelector.MetricContext.MetricNamespace)+"%"))
			}
		}

		conds = append(conds, sb.And(fieldConds...))
		limit += fieldKeySelector.Limit
	}
	sb.Where(sb.Or(conds...))
	if limit == 0 {
		limit = 1000
	}

	sb.Limit(limit)
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMeterKeys.Error())
	}
	defer rows.Close()

	keys := []*telemetrytypes.TelemetryFieldKey{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		// reached the limit, we know there are more results
		if rowCount > limit {
			break
		}

		var name string
		err = rows.Scan(&name)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMeterKeys.Error())
		}
		// meter labels are stored as strings in the labels JSON and have no
		// attribute context, so only the data type is known
		keys = append(keys, &telemetrytypes.TelemetryFieldKey{
			Name:          name,
			Signal:        telemetrytypes.SignalMetrics,
			FieldDataType: telemetrytypes.FieldDataTypeString,
		})
	}

	if rows.Err() != nil {
		return nil, false, errors.Wrap(rows.Err(), errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMeterKeys.Error())
	}

	// hit the limit?
	complete := rowCount <= limit

	return keys, complete, nil

}

// applyBackwardCompatibleKeys adds backward compatible key aliases to the map.
func applyBackwardCompatibleKeys(mapOfKeys map[string][]*telemetrytypes.TelemetryFieldKey) {
	// Get backward compatible keys for all signals
	backwardCompatKeysBySignal := map[telemetrytypes.Signal]BackwardCompatibleKeyMap{
		telemetrytypes.SignalTraces:  GetBackwardCompatKeysForSignal(telemetrytypes.SignalTraces),
		telemetrytypes.SignalLogs:    GetBackwardCompatKeysForSignal(telemetrytypes.SignalLogs),
		telemetrytypes.SignalMetrics: GetBackwardCompatKeysForSignal(telemetrytypes.SignalMetrics),
	}

	// Iterate over existing keys and add aliases if they exist in backward compat mapping
	for srcKey, srcKeys := range mapOfKeys {
		for _, srcKeyEntry := range srcKeys {
			backwardCompatKeys := backwardCompatKeysBySignal[srcKeyEntry.Signal]
			if backwardCompatKeys == nil {
				continue
			}

			if aliasKey, ok := backwardCompatKeys[srcKey]; ok {
				if _, aliasExists := mapOfKeys[aliasKey]; !aliasExists {
					aliasKeyEntry := &telemetrytypes.TelemetryFieldKey{
						Name:          aliasKey,
						Signal:        srcKeyEntry.Signal,
						FieldContext:  srcKeyEntry.FieldContext,
						FieldDataType: srcKeyEntry.FieldDataType,
					}
					mapOfKeys[aliasKey] = []*telemetrytypes.TelemetryFieldKey{aliasKeyEntry}
				}
				// Found the alias for this signal, no need to check other entries
				break
			}
		}
	}
}

func enrichWithIntrinsicMetricKeys(keys map[string][]*telemetrytypes.TelemetryFieldKey, selectors []*telemetrytypes.FieldKeySelector) map[string][]*telemetrytypes.TelemetryFieldKey {
	if len(selectors) == 0 {
		return keys
	}

	for _, selector := range selectors {
		if selector.Signal != telemetrytypes.SignalMetrics && selector.Signal != telemetrytypes.SignalUnspecified {
			continue
		}
		// If metric filters are provided, do not surface intrinsic metric keys.
		if selector.MetricContext != nil && (selector.MetricContext.MetricName != "" || selector.MetricContext.MetricNamespace != "") {
			continue
		}

		for name, key := range metricstelemetryschema.IntrinsicMetricFieldDefinitions {
			if !selectorMatchesIntrinsicField(selector, key) {
				continue
			}
			keyCopy := key
			keys[name] = append(keys[name], &keyCopy)
		}
	}

	return keys
}

func selectorMatchesIntrinsicField(selector *telemetrytypes.FieldKeySelector, definition telemetrytypes.TelemetryFieldKey) bool {
	if selector.FieldContext != telemetrytypes.FieldContextUnspecified && selector.FieldContext != definition.FieldContext {
		return false
	}

	if selector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && selector.FieldDataType != definition.FieldDataType {
		return false
	}

	return matchesSelectorName(selector.Name, definition.Name, selector.SelectorMatchType)
}

func matchesSelectorName(selectorName, target string, matchType telemetrytypes.FieldSelectorMatchType) bool {
	if selectorName == "" {
		return true
	}

	switch matchType {
	case telemetrytypes.FieldSelectorMatchTypeExact:
		return strings.EqualFold(selectorName, target)
	default:
		return strings.Contains(strings.ToLower(target), strings.ToLower(selectorName))
	}
}

func (t *telemetryMetaStore) GetKeys(ctx context.Context, orgID valuer.UUID, fieldKeySelector *telemetrytypes.FieldKeySelector) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {
	var keys []*telemetrytypes.TelemetryFieldKey
	var complete = true
	var err error
	selectors := []*telemetrytypes.FieldKeySelector{}

	if fieldKeySelector != nil {
		selectors = []*telemetrytypes.FieldKeySelector{fieldKeySelector}
	}

	switch fieldKeySelector.Signal {
	case telemetrytypes.SignalTraces:
		keys, complete, err = t.getTracesKeys(ctx, selectors)
	case telemetrytypes.SignalLogs:
		if fieldKeySelector.Source == telemetrytypes.SourceAudit {
			keys, complete, err = t.getAuditKeys(ctx, selectors)
		} else {
			keys, complete, err = t.getLogsKeys(ctx, orgID, selectors)
		}
	case telemetrytypes.SignalMetrics:
		if fieldKeySelector.Source == telemetrytypes.SourceMeter {
			keys, complete, err = t.getMeterSourceMetricKeys(ctx, selectors)
		} else {
			keys, complete, err = t.getMetricsKeys(ctx, selectors)
		}
	case telemetrytypes.SignalUnspecified:
		// get traces keys
		tracesKeys, tracesComplete, err := t.getTracesKeys(ctx, selectors)
		if err != nil {
			return nil, false, err
		}
		keys = append(keys, tracesKeys...)

		// get logs keys
		logsKeys, logsComplete, err := t.getLogsKeys(ctx, orgID, selectors)
		if err != nil {
			return nil, false, err
		}
		keys = append(keys, logsKeys...)

		// get metrics keys
		metricsKeys, metricsComplete, err := t.getMetricsKeys(ctx, selectors)
		if err != nil {
			return nil, false, err
		}
		keys = append(keys, metricsKeys...)

		complete = tracesComplete && logsComplete && metricsComplete
	}
	if err != nil {
		return nil, false, err
	}

	mapOfKeys := make(map[string][]*telemetrytypes.TelemetryFieldKey)
	for _, key := range keys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}

	applyBackwardCompatibleKeys(mapOfKeys)
	mapOfKeys = enrichWithIntrinsicMetricKeys(mapOfKeys, selectors)

	return mapOfKeys, complete, nil
}

func (t *telemetryMetaStore) GetKeysMulti(ctx context.Context, orgID valuer.UUID, fieldKeySelectors []*telemetrytypes.FieldKeySelector) (map[string][]*telemetrytypes.TelemetryFieldKey, bool, error) {

	logsSelectors := []*telemetrytypes.FieldKeySelector{}
	auditSelectors := []*telemetrytypes.FieldKeySelector{}
	tracesSelectors := []*telemetrytypes.FieldKeySelector{}
	metricsSelectors := []*telemetrytypes.FieldKeySelector{}
	meterSourceMetricsSelectors := []*telemetrytypes.FieldKeySelector{}

	for _, fieldKeySelector := range fieldKeySelectors {
		switch fieldKeySelector.Signal {
		case telemetrytypes.SignalLogs:
			if fieldKeySelector.Source == telemetrytypes.SourceAudit {
				auditSelectors = append(auditSelectors, fieldKeySelector)
			} else {
				logsSelectors = append(logsSelectors, fieldKeySelector)
			}
		case telemetrytypes.SignalTraces:
			tracesSelectors = append(tracesSelectors, fieldKeySelector)
		case telemetrytypes.SignalMetrics:
			if fieldKeySelector.Source == telemetrytypes.SourceMeter {
				meterSourceMetricsSelectors = append(meterSourceMetricsSelectors, fieldKeySelector)
			} else {
				metricsSelectors = append(metricsSelectors, fieldKeySelector)
			}
		case telemetrytypes.SignalUnspecified:
			logsSelectors = append(logsSelectors, fieldKeySelector)
			tracesSelectors = append(tracesSelectors, fieldKeySelector)
			metricsSelectors = append(metricsSelectors, fieldKeySelector)
		}
	}

	logsKeys, logsComplete, err := t.getLogsKeys(ctx, orgID, logsSelectors)
	if err != nil {
		return nil, false, err
	}
	auditKeys, auditComplete, err := t.getAuditKeys(ctx, auditSelectors)
	if err != nil {
		return nil, false, err
	}
	tracesKeys, tracesComplete, err := t.getTracesKeys(ctx, tracesSelectors)
	if err != nil {
		return nil, false, err
	}
	metricsKeys, metricsComplete, err := t.getMetricsKeys(ctx, metricsSelectors)
	if err != nil {
		return nil, false, err
	}

	meterSourceMetricsKeys, _, err := t.getMeterSourceMetricKeys(ctx, meterSourceMetricsSelectors)
	if err != nil {
		return nil, false, err
	}
	// Complete only if all queries are complete
	complete := logsComplete && auditComplete && tracesComplete && metricsComplete

	mapOfKeys := make(map[string][]*telemetrytypes.TelemetryFieldKey)
	for _, key := range logsKeys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}
	for _, key := range auditKeys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}
	for _, key := range tracesKeys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}
	for _, key := range metricsKeys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}
	for _, key := range meterSourceMetricsKeys {
		mapOfKeys[key.Name] = append(mapOfKeys[key.Name], key)
	}

	applyBackwardCompatibleKeys(mapOfKeys)
	mapOfKeys = enrichWithIntrinsicMetricKeys(mapOfKeys, fieldKeySelectors)

	return mapOfKeys, complete, nil
}

func (t *telemetryMetaStore) GetKey(ctx context.Context, orgID valuer.UUID, fieldKeySelector *telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, error) {
	keys, _, err := t.GetKeys(ctx, orgID, fieldKeySelector)
	if err != nil {
		return nil, err
	}
	return keys[fieldKeySelector.Name], nil
}

func (t *telemetryMetaStore) getRelatedValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) ([]string, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  fieldValueSelector.Signal.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getRelatedValues",
	})

	// nothing to return as "related" value if there is nothing to filter on
	if fieldValueSelector.ExistingQuery == "" {
		return nil, true, nil
	}

	// audit logs do not write to signoz_metadata.distributed_attributes_metadata
	if fieldValueSelector.Signal == telemetrytypes.SignalLogs && fieldValueSelector.Source == telemetrytypes.SourceAudit {
		return nil, true, nil
	}

	key := &telemetrytypes.TelemetryFieldKey{
		Name:          fieldValueSelector.Name,
		Signal:        fieldValueSelector.Signal,
		FieldContext:  fieldValueSelector.FieldContext,
		FieldDataType: fieldValueSelector.FieldDataType,
	}

	q := querybuilder.NewQueryInfo(ctx, orgID, t.fl, fieldValueSelector.Signal, nil, 0, 0)
	// One column per family spelling, merged current-first, so the
	// suggestions cover rows that carry only an old spelling.
	names := t.familyValueNames(ctx, orgID, fieldValueSelector.Signal, fieldValueSelector)
	memberColumns := make([]string, 0, len(names))
	for _, name := range names {
		memberKey := &telemetrytypes.TelemetryFieldKey{
			Name:          name,
			Signal:        fieldValueSelector.Signal,
			FieldContext:  fieldValueSelector.FieldContext,
			FieldDataType: fieldValueSelector.FieldDataType,
		}
		memberRead, err := t.storage.Read(ctx, q, memberKey)
		memberColumn := memberRead.SQL
		if err != nil {
			// we don't have a explicit column to select from the related metadata table
			// so we will select either from resource_attributes or attributes table
			// in that order
			resourceRead, _ := t.storage.Read(ctx, q, &telemetrytypes.TelemetryFieldKey{
				Name:          name,
				FieldContext:  telemetrytypes.FieldContextResource,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			})
			attributeRead, _ := t.storage.Read(ctx, q, &telemetrytypes.TelemetryFieldKey{
				Name:          name,
				FieldContext:  telemetrytypes.FieldContextAttribute,
				FieldDataType: telemetrytypes.FieldDataTypeString,
			})
			memberColumn = fmt.Sprintf("if(notEmpty(%s), %s, %s)", resourceRead.SQL, resourceRead.SQL, attributeRead.SQL)
		}
		memberColumns = append(memberColumns, memberColumn)
	}
	selectColumn := memberColumns[len(memberColumns)-1]
	for i := len(memberColumns) - 2; i >= 0; i-- {
		selectColumn = fmt.Sprintf("if(notEmpty(%s), %s, %s)", memberColumns[i], memberColumns[i], selectColumn)
	}

	sb := sqlbuilder.Select("DISTINCT " + sqlbuilder.Escape(selectColumn)).From(t.relatedMetadataDBName + "." + t.relatedMetadataTblName)
	// rows without the key read as empty; drop them so they do not count towards the limit
	sb.Where(sqlbuilder.Escape(fmt.Sprintf("notEmpty(%s)", selectColumn)))

	if len(fieldValueSelector.ExistingQuery) != 0 {
		keySelectors := querybuilder.QueryStringToKeysSelectors(fieldValueSelector.ExistingQuery)
		for _, keySelector := range keySelectors {
			keySelector.Signal = fieldValueSelector.Signal
		}
		keySelectors = querybuilder.ExpandKeySelectorsForFamilies(ctx, orgID, t.fl, keySelectors)
		keys, _, err := t.GetKeysMulti(ctx, orgID, keySelectors)
		if err != nil {
			return nil, false, err
		}

		whereClause, err := querybuilder.PrepareWhereClause(fieldValueSelector.ExistingQuery, querybuilder.FilterExprVisitorOpts{
			Context:   ctx,
			Query:     q,
			Storage:   t.storage,
			Logger:    t.logger,
			FieldKeys: keys,
		})
		if err != nil {
			t.logger.WarnContext(ctx, "error parsing existing query for related values", errors.Attr(err))
		}
		if !whereClause.IsEmpty() {
			sb.AddWhereClause(whereClause.WhereClause)
		}
	}

	if fieldValueSelector.StartUnixMilli != 0 {
		sb.Where(sb.GE("unix_milli", fieldValueSelector.StartUnixMilli))
	}

	if fieldValueSelector.EndUnixMilli != 0 {
		sb.Where(sb.LE("unix_milli", fieldValueSelector.EndUnixMilli))
	}

	// scope to the requested signal's rows;
	if fieldValueSelector.Signal != telemetrytypes.SignalUnspecified {
		sb.Where(sb.E("data_source", fieldValueSelector.Signal.StringValue()))
	}

	if fieldValueSelector.Value != "" {
		var conds []string
		if fieldValueSelector.FieldContext != telemetrytypes.FieldContextAttribute &&
			fieldValueSelector.FieldContext != telemetrytypes.FieldContextResource {
			origContext := key.FieldContext

			// search on attributes
			key.FieldContext = telemetrytypes.FieldContextAttribute
			attrConds, err := t.containsConditions(ctx, q, key, names, fieldValueSelector.Value, sb)
			if err == nil {
				conds = append(conds, attrConds...)
			}

			// search on resource
			key.FieldContext = telemetrytypes.FieldContextResource
			resourceConds, err := t.containsConditions(ctx, q, key, names, fieldValueSelector.Value, sb)
			if err == nil {
				conds = append(conds, resourceConds...)
			}
			key.FieldContext = origContext
		} else {
			keyConds, err := t.containsConditions(ctx, q, key, names, fieldValueSelector.Value, sb)
			if err == nil {
				conds = append(conds, keyConds...)
			}
		}

		if len(conds) != 0 {
			// the key may sit in the resource or attribute map (or both), so OR the
			// two conditions — match if the key's value in either map contains searchText.
			sb.Where(sb.Or(conds...))
		}
	}

	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}
	// query one extra to check if we hit the limit
	sb.Limit(limit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	t.logger.DebugContext(ctx, "query for related values", slog.String("query", query), slog.Any("args", args))

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, ErrFailedToGetRelatedValues
	}
	defer rows.Close()

	var attributeValues []string
	rowCount := 0
	for rows.Next() {
		rowCount++
		// reached the limit, we know there are more results
		if rowCount > limit {
			break
		}

		var value string
		if err := rows.Scan(&value); err != nil {
			return nil, false, ErrFailedToGetRelatedValues
		}
		if value != "" {
			attributeValues = append(attributeValues, value)
		}
	}

	// hit the limit?
	complete := rowCount <= limit

	return attributeValues, complete, nil
}

func (t *telemetryMetaStore) GetRelatedValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) ([]string, bool, error) {
	selectors := fieldValueSelector.NameMatchSelectors()
	if len(selectors) == 1 {
		return t.getRelatedValues(ctx, orgID, fieldValueSelector)
	}

	all := make([]*telemetrytypes.TelemetryFieldValues, 0, len(selectors))
	complete := true
	for _, selector := range selectors {
		values, selectorComplete, err := t.getRelatedValues(ctx, orgID, selector)
		if err != nil {
			return nil, false, err
		}
		all = append(all, &telemetrytypes.TelemetryFieldValues{RelatedValues: values})
		complete = complete && selectorComplete
	}

	merged, mergeComplete := mergeFieldValues(fieldValueSelector.Limit, all...)
	return merged.RelatedValues, complete && mergeComplete, nil
}

func (t *telemetryMetaStore) getSpanFieldValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalTraces.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getSpanFieldValues",
	})

	if values, ok := spanSearchScopeFieldValues(fieldValueSelector.Name, fieldValueSelector.Value); ok {
		return values, true, nil
	}
	knownBool := isKnownBoolField(fieldValueSelector, tracestelemetryschema.IntrinsicFields, tracestelemetryschema.CalculatedFields)
	names := t.familyValueNames(ctx, orgID, telemetrytypes.SignalTraces, fieldValueSelector)
	// unix_milli is the hour of the span start
	return t.getTagTableValues(ctx, t.tracesDBName+"."+t.tracesFieldsTblName, fieldValueSelector, names, knownBool)
}

func (t *telemetryMetaStore) getLogFieldValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalLogs.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getLogFieldValues",
	})

	knownBool := isKnownBoolField(fieldValueSelector, logstelemetryschema.IntrinsicFields)
	names := t.familyValueNames(ctx, orgID, telemetrytypes.SignalLogs, fieldValueSelector)
	// unix_milli is the hour the log was ingested, not the log's own timestamp
	return t.getTagTableValues(ctx, t.logsDBName+"."+t.logsFieldsTblName, fieldValueSelector, names, knownBool)
}

// tagKeyCondition matches the requested key, or every spelling of its
// family when there is more than one.
func tagKeyCondition(sb *sqlbuilder.SelectBuilder, name string, names []string) string {
	if len(names) > 1 {
		return sb.In("tag_key", sqlbuilder.List(names))
	}
	return sb.E("tag_key", name)
}

// tagTableSinceDay restricts rows to the tag table's day partitions from the
// start's day on. Partitions are toDate(unix_milli / 1000) in the server's
// timezone, and a value's surviving row within a day carries whichever hour
// was inserted last, so the day is the finest safe unit.
func tagTableSinceDay(sb *sqlbuilder.SelectBuilder, startUnixMilli int64) {
	if startUnixMilli != 0 {
		sb.Where(fmt.Sprintf("toDate(unix_milli / 1000) >= toDate(%d)", startUnixMilli/1000))
	}
}

// tagTableHasBoolRows reports whether the tag table holds a bool row for the
// key. Bool rows carry no value, so one row is enough to know the key takes
// the values true and false.
func (t *telemetryMetaStore) tagTableHasBoolRows(ctx context.Context, table string, selector *telemetrytypes.FieldValueSelector, names []string) (bool, error) {
	sb := sqlbuilder.Select("1").From(table)
	sb.Where(tagKeyCondition(sb, selector.Name, names))
	sb.Where(sb.E("tag_data_type", telemetrytypes.FieldDataTypeBool.TagDataType()))
	if selector.FieldContext != telemetrytypes.FieldContextUnspecified {
		sb.Where(sb.E("tag_type", selector.FieldContext.TagType()))
	}
	tagTableSinceDay(sb, selector.StartUnixMilli)
	sb.Limit(1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
	}
	defer rows.Close()
	return rows.Next(), rows.Err()
}

// getTagTableValues returns the string and number values of the key from a
// tag table, and true and false when the key is a known bool field or the
// table holds bool rows for it. Bool rows do not count towards the limit.
func (t *telemetryMetaStore) getTagTableValues(ctx context.Context, table string, fieldValueSelector *telemetrytypes.FieldValueSelector, names []string, knownBool bool) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}

	values := &telemetrytypes.TelemetryFieldValues{}
	if knownBool {
		values.BoolValues = boolFieldValues(fieldValueSelector.Value).BoolValues
		if fieldValueSelector.FieldDataType == telemetrytypes.FieldDataTypeBool {
			return values, true, nil
		}
	} else if fieldValueSelector.FieldDataType == telemetrytypes.FieldDataTypeUnspecified {
		hasBoolRows, err := t.tagTableHasBoolRows(ctx, table, fieldValueSelector, names)
		if err != nil {
			return nil, false, err
		}
		if hasBoolRows {
			values.BoolValues = boolFieldValues(fieldValueSelector.Value).BoolValues
		}
	}

	sb := sqlbuilder.Select("DISTINCT string_value, number_value").From(table)

	if fieldValueSelector.Name != "" {
		sb.Where(tagKeyCondition(sb, fieldValueSelector.Name, names))
	}
	sb.Where(sb.NE("tag_data_type", telemetrytypes.FieldDataTypeBool.TagDataType()))

	tagTableSinceDay(sb, fieldValueSelector.StartUnixMilli)

	if fieldValueSelector.FieldContext != telemetrytypes.FieldContextUnspecified {
		sb.Where(sb.E("tag_type", fieldValueSelector.FieldContext.TagType()))
	}

	if fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
		sb.Where(sb.E("tag_data_type", fieldValueSelector.FieldDataType.TagDataType()))
	}

	if fieldValueSelector.Value != "" {
		switch fieldValueSelector.FieldDataType {
		case telemetrytypes.FieldDataTypeString:
			sb.Where(sb.ILike("string_value", "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
			sb.Where(sb.IsNotNull("number_value"))
			sb.Where(sb.ILike("toString(number_value)", "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		case telemetrytypes.FieldDataTypeUnspecified:
			// or b/w string and number
			sb.Where(sb.Or(
				sb.ILike("string_value", "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"),
				sb.ILike("toString(number_value)", "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"),
			))
		}
	}

	// query one extra to check if we hit the limit
	sb.Limit(limit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
	}
	defer rows.Close()

	seen := make(map[string]bool)
	rowCount := 0
	totalCount := 0 // Track total unique values

	for rows.Next() {
		rowCount++

		var stringValue string
		var numberValue float64
		if err := rows.Scan(&stringValue, &numberValue); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetLogsKeys.Error())
		}

		// Only add values if we haven't hit the limit yet
		if totalCount < limit {
			if _, ok := seen[stringValue]; !ok && stringValue != "" {
				values.StringValues = append(values.StringValues, stringValue)
				seen[stringValue] = true
				totalCount++
			}
			if _, ok := seen[fmt.Sprintf("%f", numberValue)]; !ok && numberValue != 0 && totalCount < limit {
				values.NumberValues = append(values.NumberValues, numberValue)
				seen[fmt.Sprintf("%f", numberValue)] = true
				totalCount++
			}
		}
	}

	// hit the limit?
	complete := rowCount <= limit

	return values, complete, nil
}

// getMetricFieldValues returns field values and whether the result is complete.
func (t *telemetryMetaStore) getMetricFieldValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getMetricFieldValues",
	})
	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}

	values, err := t.getIntrinsicMetricFieldValues(ctx, orgID, fieldValueSelector, limit)
	if err != nil {
		return nil, false, err
	}

	var remainingLimit int
	if values == nil {
		values = &telemetrytypes.TelemetryFieldValues{}
		remainingLimit = limit
	} else {
		remainingLimit = limit - values.NumValues()
	}

	if remainingLimit == 0 {
		return values, values.NumValues() < limit, nil
	}

	sb := sqlbuilder.
		Select("DISTINCT attr_string_value").
		From(t.metricsDBName + "." + t.metricsFieldsTblName)

	if fieldValueSelector.Name != "" {
		if names := t.familyValueNames(ctx, orgID, telemetrytypes.SignalMetrics, fieldValueSelector); len(names) > 1 {
			sb.Where(sb.In("attr_name", sqlbuilder.List(names)))
		} else {
			sb.Where(sb.E("attr_name", fieldValueSelector.Name))
		}
	}

	if fieldValueSelector.FieldContext != telemetrytypes.FieldContextUnspecified {
		sb.Where(sb.E("attr_type", fieldValueSelector.FieldContext.MetricAttrType()))
	}

	// attr_datatype is not filtered on: metric attributes are all strings, and it is not stored as TagDataType spells it.

	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricName != "" {
		if metricNames := querybuilder.FamilyMetricNames(ctx, orgID, t.fl, fieldValueSelector.MetricContext.MetricName); len(metricNames) > 1 {
			sb.Where(sb.In("metric_name", sqlbuilder.List(metricNames)))
		} else {
			sb.Where(sb.E("metric_name", fieldValueSelector.MetricContext.MetricName))
		}
	}
	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricNamespace != "" {
		sb.Where(sb.Like("metric_name", clickhousesql.LikePattern(fieldValueSelector.MetricContext.MetricNamespace)+"%"))
	}

	if fieldValueSelector.StartUnixMilli > 0 {
		sb.Where(sb.GE("last_reported_unix_milli", fieldValueSelector.StartUnixMilli))
	}

	if fieldValueSelector.EndUnixMilli > 0 {
		sb.Where(sb.LE("first_reported_unix_milli", fieldValueSelector.EndUnixMilli))
	}

	if fieldValueSelector.Value != "" {
		if fieldValueSelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			sb.Where(sb.E("attr_string_value", fieldValueSelector.Value))
		} else {
			sb.Where(sb.ILike("attr_string_value", "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
	}
	// query one extra to check if we hit the limit
	sb.Limit(remainingLimit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
	}
	defer rows.Close()

	rowCount := 0
	for rows.Next() {
		rowCount++
		if rowCount > remainingLimit {
			break
		}

		var stringValue string
		if err := rows.Scan(&stringValue); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
		}
		values.StringValues = append(values.StringValues, stringValue)
	}
	// hit the limit?
	complete := values.NumValues() < limit // decision on total limit
	return values, complete, nil
}

// getIntrinsicMetricFieldValues returns values, isSearchComplete, error.
func (t *telemetryMetaStore) getIntrinsicMetricFieldValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector, limit int) (*telemetrytypes.TelemetryFieldValues, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getIntrinsicMetricFieldValues",
	})
	key, ok := metricstelemetryschema.IntrinsicMetricFieldDefinitions[fieldValueSelector.Name]
	if !ok {
		return &telemetrytypes.TelemetryFieldValues{}, nil
	}

	if fieldValueSelector.Signal != telemetrytypes.SignalMetrics && fieldValueSelector.Signal != telemetrytypes.SignalUnspecified {
		return &telemetrytypes.TelemetryFieldValues{}, nil
	}

	// if the field context or data type does not match for the requested key (and is not unspecified as well),
	// we should return false to enable searching in metadata table.
	if fieldValueSelector.FieldContext != telemetrytypes.FieldContextUnspecified && fieldValueSelector.FieldContext != key.FieldContext {
		return &telemetrytypes.TelemetryFieldValues{}, nil
	}
	if fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && fieldValueSelector.FieldDataType != key.FieldDataType {
		return &telemetrytypes.TelemetryFieldValues{}, nil
	}

	// no values are surfaced for intrinsic boolean fields.
	if key.FieldDataType == telemetrytypes.FieldDataTypeBool {
		return &telemetrytypes.TelemetryFieldValues{}, nil
	}

	// Reduced metrics live in time_series_v4_reduced + the buffer (is_reduced=false), not the raw
	// tables; query those only when reduction is enabled (the tables may not exist otherwise).
	reductionEnabled := t.fl.BooleanOrEmpty(ctx, flagger.FeatureEnableMetricsReduction, featuretypes.NewFlaggerEvaluationContext(orgID))
	sources := []struct {
		tableName  string
		extraConds []string
	}{
		{metricstelemetryschema.TimeseriesV41weekTableName, nil},
	}
	if reductionEnabled {
		sources = append(sources,
			struct {
				tableName  string
				extraConds []string
			}{metricstelemetryschema.TimeseriesV4BufferTableName, []string{"is_reduced = false"}},
			struct {
				tableName  string
				extraConds []string
			}{metricstelemetryschema.TimeseriesV4ReducedTableName, nil},
		)
	}

	values := &telemetrytypes.TelemetryFieldValues{}
	seen := make(map[string]struct{})
	for _, src := range sources {
		if len(values.StringValues) >= limit {
			break
		}
		tableValues, err := t.getIntrinsicMetricFieldValuesForTable(ctx, fieldValueSelector, key, src.tableName, limit, src.extraConds...)
		if err != nil {
			return nil, err
		}
		for _, str := range tableValues {
			if _, ok := seen[str]; ok {
				continue
			}
			seen[str] = struct{}{}
			values.StringValues = append(values.StringValues, str)
			if len(values.StringValues) >= limit {
				break
			}
		}
	}
	return values, nil
}

// getIntrinsicMetricFieldValuesForTable returns the distinct intrinsic field values for the
// given key from a single time series table. extraConds are appended verbatim (e.g. the
// buffer's "is_reduced = false" filter).
func (t *telemetryMetaStore) getIntrinsicMetricFieldValuesForTable(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, key telemetrytypes.TelemetryFieldKey, tableName string, limit int, extraConds ...string) ([]string, error) {
	sb := sqlbuilder.Select(sqlbuilder.Escape(key.Name)).
		From(t.metricsDBName + "." + tableName)

	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricName != "" {
		sb.Where(sb.E("metric_name", fieldValueSelector.MetricContext.MetricName))
	}
	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricNamespace != "" {
		sb.Where(sb.Like("metric_name", clickhousesql.LikePattern(fieldValueSelector.MetricContext.MetricNamespace)+"%"))
	}

	if fieldValueSelector.StartUnixMilli > 0 {
		sb.Where(sb.GE("unix_milli", fieldValueSelector.StartUnixMilli))
	}

	if fieldValueSelector.EndUnixMilli > 0 {
		sb.Where(sb.LE("unix_milli", fieldValueSelector.EndUnixMilli))
	}

	if fieldValueSelector.Value != "" {
		if fieldValueSelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			sb.Where(sb.E(key.Name, fieldValueSelector.Value))
		} else {
			sb.Where(sb.ILike(key.Name, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
	}

	for _, cond := range extraConds {
		sb.Where(cond)
	}

	sb.GroupBy(sqlbuilder.Escape(key.Name))
	sb.Limit(limit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
	}
	defer rows.Close()

	var values []string
	rowCount := 0
	for rows.Next() {
		rowCount++
		if rowCount > limit {
			break
		}

		var str string
		if err := rows.Scan(&str); err != nil {
			return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMetricsKeys.Error())
		}
		values = append(values, str)
	}
	return values, nil
}

func (t *telemetryMetaStore) getMeterSourceMetricFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getMeterSourceMetricFieldValues",
	})
	sb := sqlbuilder.Select("DISTINCT arrayJoin(JSONExtractKeysAndValues(labels, 'String')) AS attr").
		From(t.meterDBName + "." + t.meterFieldsTblName)

	if fieldValueSelector.Name != "" {
		sb.Where(sb.E("attr.1", fieldValueSelector.Name))
	}
	sb.Where(sb.NotLike("attr.1", "\\_\\_%"))

	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricName != "" {
		sb.Where(sb.E("metric_name", fieldValueSelector.MetricContext.MetricName))
	}
	if fieldValueSelector.MetricContext != nil && fieldValueSelector.MetricContext.MetricNamespace != "" {
		sb.Where(sb.Like("metric_name", clickhousesql.LikePattern(fieldValueSelector.MetricContext.MetricNamespace)+"%"))
	}

	if fieldValueSelector.Value != "" {
		if fieldValueSelector.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			sb.Where(sb.E("attr.2", fieldValueSelector.Value))
		} else {
			sb.Where(sb.Like("attr.2", "%"+fieldValueSelector.Value+"%"))
		}
	}
	sb.Where(sb.NE("attr.2", ""))

	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}
	// query one extra to check if we hit the limit
	sb.Limit(limit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMeterValues.Error())
	}
	defer rows.Close()

	values := &telemetrytypes.TelemetryFieldValues{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		// reached the limit, we know there are more results
		if rowCount > limit {
			break
		}

		var attribute []string
		if err := rows.Scan(&attribute); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetMeterValues.Error())
		}
		if len(attribute) > 1 {
			values.StringValues = append(values.StringValues, attribute[1])
		}
	}

	// hit the limit?
	complete := rowCount <= limit
	return values, complete, nil
}

// mergeFieldValues dedupes the values into one result and reports false when the
// limit dropped any. Bool values stay outside the limit, as in getTagTableValues.
func mergeFieldValues(limit int, values ...*telemetrytypes.TelemetryFieldValues) (*telemetrytypes.TelemetryFieldValues, bool) {
	if limit == 0 {
		limit = 50
	}

	merged := &telemetrytypes.TelemetryFieldValues{}
	seen := make(map[any]bool)
	seenRelated := make(map[any]bool)
	seenBool := make(map[bool]bool)
	count := 0
	complete := true
	admit := func(seenValues map[any]bool, value any) bool {
		if seenValues[value] {
			return false
		}
		if count >= limit {
			complete = false
			return false
		}
		seenValues[value] = true
		count++
		return true
	}

	for _, v := range values {
		for _, value := range v.StringValues {
			if admit(seen, value) {
				merged.StringValues = append(merged.StringValues, value)
			}
		}
		for _, value := range v.NumberValues {
			if admit(seen, value) {
				merged.NumberValues = append(merged.NumberValues, value)
			}
		}
		for _, value := range v.RelatedValues {
			if admit(seenRelated, value) {
				merged.RelatedValues = append(merged.RelatedValues, value)
			}
		}
		for _, value := range v.BoolValues {
			if !seenBool[value] {
				seenBool[value] = true
				merged.BoolValues = append(merged.BoolValues, value)
			}
		}
	}
	return merged, complete
}

func populateAllUnspecifiedValues(allUnspecifiedValues *telemetrytypes.TelemetryFieldValues, mapOfValues map[any]bool, mapOfRelatedValues map[any]bool, values *telemetrytypes.TelemetryFieldValues, limit int) bool {
	complete := true
	totalCount := len(mapOfValues) + len(mapOfRelatedValues)

	for _, value := range values.StringValues {
		if totalCount >= limit {
			complete = false
			break
		}
		if _, ok := mapOfValues[value]; !ok {
			mapOfValues[value] = true
			allUnspecifiedValues.StringValues = append(allUnspecifiedValues.StringValues, value)
			totalCount++
		}
	}

	for _, value := range values.NumberValues {
		if totalCount >= limit {
			complete = false
			break
		}
		if _, ok := mapOfValues[value]; !ok {
			mapOfValues[value] = true
			allUnspecifiedValues.NumberValues = append(allUnspecifiedValues.NumberValues, value)
			totalCount++
		}
	}

	for _, value := range values.BoolValues {
		if totalCount >= limit {
			complete = false
			break
		}
		if _, ok := mapOfValues[value]; !ok {
			mapOfValues[value] = true
			allUnspecifiedValues.BoolValues = append(allUnspecifiedValues.BoolValues, value)
			totalCount++
		}
	}

	for _, value := range values.RelatedValues {
		if totalCount >= limit {
			complete = false
			break
		}
		if _, ok := mapOfRelatedValues[value]; !ok {
			mapOfRelatedValues[value] = true
			allUnspecifiedValues.RelatedValues = append(allUnspecifiedValues.RelatedValues, value)
			totalCount++
		}
	}

	return complete
}

// GetAllValues returns all values and whether the result is complete.
func (t *telemetryMetaStore) GetAllValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	selectors := fieldValueSelector.NameMatchSelectors()
	if len(selectors) == 1 {
		return t.getAllValues(ctx, orgID, fieldValueSelector)
	}

	all := make([]*telemetrytypes.TelemetryFieldValues, 0, len(selectors))
	complete := true
	for _, selector := range selectors {
		values, selectorComplete, err := t.getAllValues(ctx, orgID, selector)
		if err != nil {
			return nil, false, err
		}
		all = append(all, values)
		complete = complete && selectorComplete
	}

	merged, mergeComplete := mergeFieldValues(fieldValueSelector.Limit, all...)
	return merged, complete && mergeComplete, nil
}

func (t *telemetryMetaStore) getAllValues(ctx context.Context, orgID valuer.UUID, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	values := &telemetrytypes.TelemetryFieldValues{}
	var complete = true
	var err error

	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}

	switch fieldValueSelector.Signal {
	case telemetrytypes.SignalTraces:
		values, complete, err = t.getSpanFieldValues(ctx, orgID, fieldValueSelector)
	case telemetrytypes.SignalLogs:
		if fieldValueSelector.Source == telemetrytypes.SourceAudit {
			values, complete, err = t.getAuditFieldValues(ctx, fieldValueSelector)
		} else {
			values, complete, err = t.getLogFieldValues(ctx, orgID, fieldValueSelector)
		}
	case telemetrytypes.SignalMetrics:
		if fieldValueSelector.Source == telemetrytypes.SourceMeter {
			values, complete, err = t.getMeterSourceMetricFieldValues(ctx, fieldValueSelector)
		} else {
			values, complete, err = t.getMetricFieldValues(ctx, orgID, fieldValueSelector)
		}
	case telemetrytypes.SignalUnspecified:
		mapOfValues := make(map[any]bool)
		mapOfRelatedValues := make(map[any]bool)
		allUnspecifiedValues := &telemetrytypes.TelemetryFieldValues{}

		tracesValues, tracesComplete, err := t.getSpanFieldValues(ctx, orgID, fieldValueSelector)
		if err == nil {
			populateComplete := populateAllUnspecifiedValues(allUnspecifiedValues, mapOfValues, mapOfRelatedValues, tracesValues, limit)
			complete = complete && tracesComplete && populateComplete
		}

		logsValues, logsComplete, err := t.getLogFieldValues(ctx, orgID, fieldValueSelector)
		if err == nil {
			populateComplete := populateAllUnspecifiedValues(allUnspecifiedValues, mapOfValues, mapOfRelatedValues, logsValues, limit)
			complete = complete && logsComplete && populateComplete
		}

		metricsValues, metricsComplete, err := t.getMetricFieldValues(ctx, orgID, fieldValueSelector)
		if err == nil {
			populateComplete := populateAllUnspecifiedValues(allUnspecifiedValues, mapOfValues, mapOfRelatedValues, metricsValues, limit)
			complete = complete && metricsComplete && populateComplete
		}

		values = allUnspecifiedValues
	}

	if err != nil {
		return nil, false, err
	}
	return values, complete, nil
}

func (t *telemetryMetaStore) FetchTemporality(ctx context.Context, orgID valuer.UUID, queryTimeRangeStartTs, queryTimeRangeEndTs uint64, metricName string) (metrictypes.Temporality, error) {
	if metricName == "" {
		return metrictypes.Unknown, errors.Newf(errors.TypeInternal, errors.CodeInternal, "metric name cannot be empty")
	}

	temporalityMap, err := t.FetchTemporalityMulti(ctx, orgID, queryTimeRangeStartTs, queryTimeRangeEndTs, metricName)
	if err != nil {
		return metrictypes.Unknown, err
	}

	temporality, ok := temporalityMap[metricName]
	if !ok {
		return metrictypes.Unknown, nil
	}

	return temporality, nil
}

func (t *telemetryMetaStore) FetchTemporalityMulti(ctx context.Context, orgID valuer.UUID, queryTimeRangeStartTs, queryTimeRangeEndTs uint64, metricNames ...string) (map[string]metrictypes.Temporality, error) {
	temporalities, _, _, err := t.FetchTemporalityAndTypeMulti(ctx, orgID, queryTimeRangeStartTs, queryTimeRangeEndTs, metricNames...)
	return temporalities, err
}

func (t *telemetryMetaStore) FetchTemporalityAndTypeMulti(ctx context.Context, orgID valuer.UUID, queryTimeRangeStartTs, queryTimeRangeEndTs uint64, metricNames ...string) (map[string]metrictypes.Temporality, map[string]metrictypes.Type, map[string]bool, error) {
	if len(metricNames) == 0 {
		return make(map[string]metrictypes.Temporality), make(map[string]metrictypes.Type), make(map[string]bool), nil
	}

	reductionEnabled := t.fl.BooleanOrEmpty(ctx, flagger.FeatureEnableMetricsReduction, featuretypes.NewFlaggerEvaluationContext(orgID))

	temporalities := make(map[string]metrictypes.Temporality)
	types := make(map[string]metrictypes.Type)
	metricsTemporality, metricTypes, reduced, err := t.fetchMetricsTemporalityAndType(ctx, queryTimeRangeStartTs, queryTimeRangeEndTs, reductionEnabled, metricNames...)
	if err != nil {
		return nil, nil, nil, err
	}
	meterMetricsTemporality, meterMetricsTypes, err := t.fetchMeterSourceMetricsTemporalityAndType(ctx, metricNames...)
	if err != nil {
		return nil, nil, nil, err
	}

	// For metrics not found in the database, set to Unknown
	for _, metricName := range metricNames {
		if temporality, exists := metricsTemporality[metricName]; exists && len(temporality) > 0 {
			if len(temporality) > 1 {
				temporalities[metricName] = metrictypes.Multiple
			} else {
				temporalities[metricName] = temporality[0]
			}
		} else if temporality, exists := meterMetricsTemporality[metricName]; exists {
			temporalities[metricName] = temporality
		} else {
			temporalities[metricName] = metrictypes.Unknown
		}
		if metricType, exists := metricTypes[metricName]; exists {
			types[metricName] = metricType
		} else if meterMetricType, exists := meterMetricsTypes[metricName]; exists {
			types[metricName] = meterMetricType
		} else {
			types[metricName] = metrictypes.UnspecifiedType
		}
	}

	return temporalities, types, reduced, nil
}

func (t *telemetryMetaStore) fetchMetricsTemporalityAndType(ctx context.Context, queryTimeRangeStartTs, queryTimeRangeEndTs uint64, reductionEnabled bool, metricNames ...string) (map[string][]metrictypes.Temporality, map[string]metrictypes.Type, map[string]bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "fetchMetricsTemporalityAndType",
	})
	adjustedStartTs, adjustedEndTs, tsTableName, _ := metricstelemetryschema.WhichTSTableToUse(queryTimeRangeStartTs, queryTimeRangeEndTs, false, nil)

	temporalities, types, err := t.fetchTemporalityTypeForTable(ctx, tsTableName, adjustedStartTs, adjustedEndTs, metricNames)
	if err != nil {
		return nil, nil, nil, err
	}

	reduced := make(map[string]bool)
	if reductionEnabled {
		bufferTemporalities, bufferTypes, err := t.fetchTemporalityTypeForTable(ctx, metricstelemetryschema.TimeseriesV4BufferTableName, adjustedStartTs, adjustedEndTs, metricNames, "is_reduced = false")
		if err != nil {
			return nil, nil, nil, err
		}
		for metricName, bufferTemps := range bufferTemporalities {
			temporalities[metricName] = unionTemporalities(temporalities[metricName], bufferTemps)
		}
		for metricName, metricType := range bufferTypes {
			if _, ok := types[metricName]; !ok {
				types[metricName] = metricType
			}
		}

		reducedTemporalities, reducedTypes, err := t.fetchTemporalityTypeForTable(ctx, metricstelemetryschema.TimeseriesV4ReducedTableName, adjustedStartTs, adjustedEndTs, metricNames)
		if err != nil {
			return nil, nil, nil, err
		}
		for metricName := range reducedTypes {
			reduced[metricName] = true
		}
		for metricName, reducedTemps := range reducedTemporalities {
			if len(temporalities[metricName]) == 0 {
				temporalities[metricName] = reducedTemps
			}
		}
		for metricName, metricType := range reducedTypes {
			if _, ok := types[metricName]; !ok {
				types[metricName] = metricType
			}
		}
	}

	return temporalities, types, reduced, nil
}

// unionTemporalities appends the distinct temporalities from additional to existing.
func unionTemporalities(existing, additional []metrictypes.Temporality) []metrictypes.Temporality {
	for _, t := range additional {
		found := false
		for _, e := range existing {
			if e == t {
				found = true
				break
			}
		}
		if !found {
			existing = append(existing, t)
		}
	}
	return existing
}

// resolveMetricType applies the non-monotonic-cumulative-sum-as-gauge rule.
// Monotonicity is only meaningful for cumulative sums; delta sums always stay Sum.
func resolveMetricType(metricType metrictypes.Type, isMonotonic bool, temporality metrictypes.Temporality) metrictypes.Type {
	if metricType == metrictypes.SumType && !isMonotonic && temporality == metrictypes.Cumulative {
		return metrictypes.GaugeType
	}
	return metricType
}

func (t *telemetryMetaStore) fetchTemporalityTypeForTable(ctx context.Context, tableName string, adjustedStartTs, adjustedEndTs uint64, metricNames []string, extraConds ...string) (map[string][]metrictypes.Temporality, map[string]metrictypes.Type, error) {
	temporalities := make(map[string][]metrictypes.Temporality)
	types := make(map[string]metrictypes.Type)

	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("metric_name", "temporality", "any(type) AS type", "argMax(is_monotonic, unix_milli) as is_monotonic")
	sb.From(t.metricsDBName + "." + tableName)
	conds := []string{
		sb.In("metric_name", metricNames),
		sb.GTE("unix_milli", adjustedStartTs),
		sb.LT("unix_milli", adjustedEndTs),
	}
	conds = append(conds, extraConds...)
	sb.Where(conds...)
	sb.GroupBy("metric_name", "temporality")

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	t.logger.DebugContext(ctx, "fetching metric temporality", slog.String("query", query), slog.Any("args", args))

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to fetch metric temporality")
	}
	defer rows.Close()

	for rows.Next() {
		var metricName string
		var temporality metrictypes.Temporality
		var metricType metrictypes.Type
		var isMonotonic bool
		if err := rows.Scan(&metricName, &temporality, &metricType, &isMonotonic); err != nil {
			return nil, nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to scan temporality result")
		}
		if temporality != metrictypes.Unknown {
			temporalities[metricName] = append(temporalities[metricName], temporality)
		}
		metricType = resolveMetricType(metricType, isMonotonic, temporality)
		types[metricName] = metricType
	}
	if err := rows.Err(); err != nil {
		return nil, nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "error iterating over metrics temporality rows")
	}

	return temporalities, types, nil
}

func (t *telemetryMetaStore) fetchMeterSourceMetricsTemporalityAndType(ctx context.Context, metricNames ...string) (map[string]metrictypes.Temporality, map[string]metrictypes.Type, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "fetchMeterSourceMetricsTemporalityAndType",
	})
	temporalities := make(map[string]metrictypes.Temporality)
	types := make(map[string]metrictypes.Type)

	sb := sqlbuilder.Select(
		"metric_name",
		"argMax(temporality, unix_milli) as temporality",
		"any(type) AS type",
		"argMax(is_monotonic, unix_milli) as is_monotonic",
	).From(t.meterDBName + "." + t.meterFieldsTblName)

	// Filter by metric names (in the temporality column due to data mix-up)
	sb.Where(sb.In("metric_name", metricNames))

	// Group by metric name to get one temporality per metric
	sb.GroupBy("metric_name")

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	t.logger.DebugContext(ctx, "fetching meter metrics temporality", slog.String("query", query), slog.Any("args", args))

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to fetch meter metric temporality")
	}
	defer rows.Close()

	// Process results
	for rows.Next() {
		var metricName string
		var temporality metrictypes.Temporality
		var metricType metrictypes.Type
		var isMonotonic bool
		if err := rows.Scan(&metricName, &temporality, &metricType, &isMonotonic); err != nil {
			return nil, nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to scan temporality result")
		}
		metricType = resolveMetricType(metricType, isMonotonic, temporality)
		temporalities[metricName] = temporality
		types[metricName] = metricType
	}

	return temporalities, types, nil
}

func fetchEvolutionEntryFromClickHouse(ctx context.Context, telemetryStore telemetrystore.TelemetryStore, table string, selectors []*telemetrytypes.EvolutionSelector) ([]*telemetrytypes.EvolutionEntry, error) {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("signal", "column_name", "column_type", "field_context", "field_name", "version", "release_time")
	sb.From(table)
	sb.OrderBy("release_time ASC")

	var clauses []string
	for _, selector := range selectors {
		var clause string

		if selector.FieldContext != telemetrytypes.FieldContextUnspecified {
			clause = sb.E("field_context", selector.FieldContext)
		}

		clause = sb.And(clause,
			sb.Or(sb.E("field_name", selector.FieldName), sb.E("field_name", "__all__")),
		)

		clauses = append(clauses, sb.And(sb.E("signal", selector.Signal), clause))
	}
	sb.Where(sb.Or(clauses...))

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var entries []*telemetrytypes.EvolutionEntry
	rows, err := telemetryStore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var entry telemetrytypes.EvolutionEntry
		var releaseTimeNs float64
		if err := rows.Scan(
			&entry.Signal,
			&entry.ColumnName,
			&entry.ColumnType,
			&entry.FieldContext,
			&entry.FieldName,
			&entry.Version,
			&releaseTimeNs,
		); err != nil {
			return nil, err
		}
		// Convert nanoseconds to time.Time
		releaseTime := time.Unix(0, int64(releaseTimeNs))
		entry.ReleaseTime = releaseTime
		entries = append(entries, &entry)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return entries, nil
}

// updateColumnEvolutionMetadataForKeys updates the evolution field for keys.
func (k *telemetryMetaStore) updateColumnEvolutionMetadataForKeys(ctx context.Context, keysToUpdate []*telemetrytypes.TelemetryFieldKey) error {
	// an empty selector list would run the evolution query without a filter
	if len(keysToUpdate) == 0 {
		return nil
	}

	var metadataKeySelectors []*telemetrytypes.EvolutionSelector
	for _, keySelector := range keysToUpdate {
		selector := &telemetrytypes.EvolutionSelector{
			Signal:       keySelector.Signal,
			FieldContext: keySelector.FieldContext,
			FieldName:    keySelector.Name,
		}
		metadataKeySelectors = append(metadataKeySelectors, selector)
	}

	evolutions, err := fetchEvolutionEntryFromClickHouse(ctx, k.telemetrystore, fmt.Sprintf("%s.%s", k.relatedMetadataDBName, k.columnEvolutionMetadataTblName), metadataKeySelectors)
	if err != nil {
		return errors.Newf(errors.TypeInternal, errors.CodeInternal, "failed to fetch evolution from clickhouse %s", err.Error())
	}

	evolutionsByUniqueKey := make(map[string][]*telemetrytypes.EvolutionEntry)
	for _, evolution := range evolutions {
		key := &telemetrytypes.EvolutionSelector{
			Signal:       evolution.Signal,
			FieldContext: evolution.FieldContext,
			FieldName:    evolution.FieldName,
		}
		evolutionsByUniqueKey[key.QualifiedName()] = append(evolutionsByUniqueKey[key.QualifiedName()], evolution)
	}

	if len(keysToUpdate) > 0 {
		for i, key := range keysToUpdate {
			selector := &telemetrytypes.EvolutionSelector{
				Signal:       key.Signal,
				FieldContext: key.FieldContext,
				FieldName:    "__all__",
			}
			// the per-field entries add to the column-wide ones, they don't replace them.
			// NOTE: if a field evolved to its own column before an __all__ migration for the
			// same signal+context, that later __all__ entry does not really apply to this field
			// (the field had already moved). We ignore that case as it does not occur currently.
			var keyEvolutions []*telemetrytypes.EvolutionEntry
			keyEvolutions = append(keyEvolutions, evolutionsByUniqueKey[selector.QualifiedName()]...)
			selector.FieldName = key.Name
			keyEvolutions = append(keyEvolutions, evolutionsByUniqueKey[selector.QualifiedName()]...)
			if len(keyEvolutions) > 0 {
				keysToUpdate[i].Evolutions = keyEvolutions
			}
		}
	}
	return nil
}

// chunkSizeFirstSeenMetricMetadata limits the number of tuples per SQL query to avoid hitting the max_query_size limit.
//
// Calculation Logic:
//
//  1. The Ceiling: 250 KB (256,000 bytes). A conservative safety limit set just below the common DB max_query_size (262KB)
//     to guarantee the database does not reject the query.
//     Reference: https://clickhouse.com/docs/operations/settings/settings#max_query_size
//
//  2. Unit Cost: ~150 bytes per tuple. The estimated "weight" of a single lookup key, summing MetricName (40B),
//     AttrName (30B), AttrValue (64B), and SQL syntax overhead (16B).
//
//  3. Theoretical Max: ~1,706 tuples. The absolute maximum capacity if all keys adhere to the average size (256,000 / 150).
//
//  4. Final Limit: 1600. Rounds down to provide a ~6% safety buffer, accounting for data outliers
//     (unusually long attribute values) and multi-byte character expansion.
const chunkSizeFirstSeenMetricMetadata = 1600

// GetFirstSeenFromMetricMetadata queries the metadata table to get the first_seen timestamp
// for each metric-attribute-value combination.
// Returns a map where key is `telemetrytypes.MetricMetadataLookupKey` and value is first_seen in milliseconds.
func (t *telemetryMetaStore) GetFirstSeenFromMetricMetadata(ctx context.Context, lookupKeys []telemetrytypes.MetricMetadataLookupKey) (map[telemetrytypes.MetricMetadataLookupKey]int64, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalMetrics.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "GetFirstSeenFromMetricMetadata",
	})
	result := make(map[telemetrytypes.MetricMetadataLookupKey]int64)

	for i := 0; i < len(lookupKeys); i += chunkSizeFirstSeenMetricMetadata {
		end := i + chunkSizeFirstSeenMetricMetadata
		if end > len(lookupKeys) {
			end = len(lookupKeys)
		}
		chunk := lookupKeys[i:end]

		sb := sqlbuilder.Select(
			"metric_name",
			"attr_name",
			"attr_string_value",
			"min(first_reported_unix_milli) AS first_seen",
		).From(t.metricsDBName + "." + t.metricsFieldsTblName)

		lookupItems := make([]interface{}, 0, len(chunk))
		for _, key := range chunk {
			lookupItems = append(lookupItems, sqlbuilder.Tuple(key.MetricName, key.AttributeName, key.AttributeValue))
		}
		sb.Where(
			sb.In(
				sqlbuilder.TupleNames("metric_name", "attr_name", "attr_string_value"),
				lookupItems...,
			),
		)
		sb.GroupBy("metric_name", "attr_name", "attr_string_value")
		sb.OrderBy("first_seen")

		query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

		rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
		if err != nil {
			return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to query metadata for first_seen")
		}

		for rows.Next() {
			var metricName, attrName, attrValue string
			var firstSeen uint64
			if err := rows.Scan(&metricName, &attrName, &attrValue, &firstSeen); err != nil {
				rows.Close()
				return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to scan metadata first_seen result")
			}
			result[telemetrytypes.MetricMetadataLookupKey{
				MetricName:     metricName,
				AttributeName:  attrName,
				AttributeValue: attrValue,
			}] = int64(firstSeen)
		}

		if err := rows.Err(); err != nil {
			rows.Close()
			return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to iterate metadata first_seen results")
		}
		rows.Close()
	}

	return result, nil
}

func (t *telemetryMetaStore) FetchLastSeenInfoMulti(ctx context.Context, orgID valuer.UUID, metricNames ...string) (map[string]int64, error) {
	lastSeenInfo, err := t.fetchLastSeenInfoForTable(ctx, metricstelemetryschema.TimeseriesV4TableName, metricNames)
	if err != nil {
		return nil, err
	}

	if t.fl.BooleanOrEmpty(ctx, flagger.FeatureEnableMetricsReduction, featuretypes.NewFlaggerEvaluationContext(orgID)) {
		reducedLastSeen, err := t.fetchLastSeenInfoForTable(ctx, metricstelemetryschema.TimeseriesV4ReducedTableName, metricNames)
		if err != nil {
			return nil, err
		}
		for metricName, ts := range reducedLastSeen {
			if ts > lastSeenInfo[metricName] {
				lastSeenInfo[metricName] = ts
			}
		}
	}

	return lastSeenInfo, nil
}

func (t *telemetryMetaStore) fetchLastSeenInfoForTable(ctx context.Context, tableName string, metricNames []string) (map[string]int64, error) {
	sb := sqlbuilder.Select(
		"metric_name",
		"max(unix_milli)",
	).
		From(t.metricsDBName + "." + tableName)
	sb.Where(sb.In("metric_name", metricNames))
	sb.GroupBy("metric_name")

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	t.logger.DebugContext(ctx, "fetching metric last seen timestamp", slog.String("query", query), slog.Any("args", args))

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to fetch metric last seen info")
	}
	defer rows.Close()

	lastSeenInfo := make(map[string]int64)
	for rows.Next() {
		var metricName string
		var unix_milli int64
		if err := rows.Scan(&metricName, &unix_milli); err != nil {
			return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "failed to scan last seen info result")
		}
		lastSeenInfo[metricName] = unix_milli
	}
	if err := rows.Err(); err != nil {
		return nil, errors.Wrapf(err, errors.TypeInternal, errors.CodeInternal, "error iterating over metrics temporality rows")
	}
	return lastSeenInfo, nil
}

// containsConditions compiles a contains search over the key and its family
// spellings, which stand as their own metadata.
func (t *telemetryMetaStore) containsConditions(ctx context.Context, q qbtypes.QueryInfo, key *telemetrytypes.TelemetryFieldKey, names []string, value string, sb *sqlbuilder.SelectBuilder) ([]string, error) {
	// A family forms only over string keys with a signal. The table stores
	// only string maps, so an unspecified data type is a string here.
	dataType := key.FieldDataType
	if dataType == telemetrytypes.FieldDataTypeUnspecified {
		dataType = telemetrytypes.FieldDataTypeString
	}
	fieldKeys := make(map[string][]*telemetrytypes.TelemetryFieldKey, len(names))
	for _, name := range names {
		fieldKeys[name] = []*telemetrytypes.TelemetryFieldKey{{
			Name:          name,
			Signal:        key.Signal,
			FieldContext:  key.FieldContext,
			FieldDataType: dataType,
		}}
	}
	conds, _, err := querybuilder.Conditions(ctx, q, t.storage, key, qbtypes.FilterOperatorContains, value, fieldKeys, false, sb)
	return conds, err
}

// familyValueNames returns the spellings whose values merge into the
// suggestions. With the flag off, the requested name alone.
func (t *telemetryMetaStore) familyValueNames(ctx context.Context, orgID valuer.UUID, signal telemetrytypes.Signal, fieldValueSelector *telemetrytypes.FieldValueSelector) []string {
	if !querybuilder.SemconvFamiliesEnabled(ctx, orgID, t.fl) {
		return []string{fieldValueSelector.Name}
	}
	selector := telemetrytypes.FieldKeySelector{
		Name:          fieldValueSelector.Name,
		Signal:        signal,
		FieldContext:  fieldValueSelector.FieldContext,
		MetricContext: fieldValueSelector.MetricContext,
	}
	if signal == telemetrytypes.SignalMetrics {
		return querybuilder.MetricLabelSpellings(selector)
	}
	return semconv.Members(semconv.KindAttribute, selector)
}

func (t *telemetryMetaStore) getAuditKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalLogs.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getAuditKeys",
	})

	if len(fieldKeySelectors) == 0 {
		return nil, true, nil
	}

	var queryAttributes, queryScope, queryResource bool
	var limit int
	for _, sel := range fieldKeySelectors {
		switch sel.FieldContext {
		case telemetrytypes.FieldContextUnspecified:
			queryAttributes = true
			queryScope = true
			queryResource = true
		case telemetrytypes.FieldContextAttribute:
			queryAttributes = true
		case telemetrytypes.FieldContextScope:
			queryScope = true
		case telemetrytypes.FieldContextResource:
			queryResource = true
		}
		limit += sel.Limit
	}
	if limit == 0 {
		limit = 1000
	}

	jsonKeys, err := t.getAuditJSONPathKeys(ctx, queryAttributes, queryScope)
	if err != nil {
		return nil, false, err
	}

	var resourceKeys []*telemetrytypes.TelemetryFieldKey
	resourceComplete := true
	if queryResource {
		resourceKeys, resourceComplete, err = t.getAuditResourceKeys(ctx, fieldKeySelectors, limit)
		if err != nil {
			return nil, false, err
		}
	}

	seen := make(map[string]struct{}, len(jsonKeys)+len(resourceKeys))
	discovered := make([]*telemetrytypes.TelemetryFieldKey, 0, len(jsonKeys)+len(resourceKeys))
	for _, key := range append(jsonKeys, resourceKeys...) {
		if !staticFieldMatchesAny(*key, fieldKeySelectors) {
			continue
		}
		id := key.Name + ";" + key.FieldContext.StringValue() + ";" + key.FieldDataType.StringValue()
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		discovered = append(discovered, key)
	}

	slices.SortFunc(discovered, func(a, b *telemetrytypes.TelemetryFieldKey) int {
		if c := cmp.Compare(getPriorityForContext(a.FieldContext), getPriorityForContext(b.FieldContext)); c != 0 {
			return c
		}
		if c := cmp.Compare(a.Name, b.Name); c != 0 {
			return c
		}
		return cmp.Compare(a.FieldDataType.StringValue(), b.FieldDataType.StringValue())
	})

	complete := resourceComplete && len(discovered) <= limit
	if len(discovered) > limit {
		discovered = discovered[:limit]
	}

	kept := make(map[string]*telemetrytypes.TelemetryFieldKey, len(discovered))
	for _, key := range discovered {
		kept[key.Name+";"+key.FieldContext.StringValue()+";"+key.FieldDataType.StringValue()] = key
	}

	return appendStaticAuditKeys(discovered, kept, fieldKeySelectors), complete, nil
}

func (t *telemetryMetaStore) getAuditJSONPathKeys(ctx context.Context, queryAttributes, queryScope bool) ([]*telemetrytypes.TelemetryFieldKey, error) {
	if !queryAttributes && !queryScope {
		return nil, nil
	}

	var selectExprs []string
	var contexts []telemetrytypes.FieldContext
	if queryAttributes {
		selectExprs = append(selectExprs, fmt.Sprintf("distinctJSONPathsAndTypes(%s)", audittelemetryschema.AttributesColumn))
		contexts = append(contexts, telemetrytypes.FieldContextAttribute)
	}
	if queryScope {
		selectExprs = append(selectExprs, fmt.Sprintf("distinctJSONPathsAndTypes(%s.attributes)", audittelemetryschema.ScopeColumn))
		contexts = append(contexts, telemetrytypes.FieldContextScope)
	}

	sb := sqlbuilder.Select(selectExprs...).From(t.auditDBName + "." + t.auditLogsTblName)
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
	}
	defer rows.Close()

	if !rows.Next() {
		if err := rows.Err(); err != nil {
			return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
		}
		return nil, nil
	}

	pathMaps := make([]map[string][]string, len(contexts))
	dests := make([]any, len(contexts))
	for i := range pathMaps {
		dests[i] = &pathMaps[i]
	}
	if err := rows.Scan(dests...); err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
	}
	if err := rows.Err(); err != nil {
		return nil, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
	}

	var keys []*telemetrytypes.TelemetryFieldKey
	for i, fieldContext := range contexts {
		for path, chTypes := range pathMaps[i] {
			seenTypes := make(map[telemetrytypes.FieldDataType]struct{}, len(chTypes))
			for _, chType := range chTypes {
				dataType := clickhouseJSONTypeToFieldDataType(chType)
				if _, ok := seenTypes[dataType]; ok {
					continue
				}
				seenTypes[dataType] = struct{}{}
				keys = append(keys, &telemetrytypes.TelemetryFieldKey{
					Name:          path,
					Signal:        telemetrytypes.SignalLogs,
					FieldContext:  fieldContext,
					FieldDataType: dataType,
				})
			}
		}
	}

	return keys, nil
}

func (t *telemetryMetaStore) getAuditResourceKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector, limit int) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
	sb := sqlbuilder.Select("DISTINCT arrayJoin(JSONExtractKeys(labels)) AS tag_key").
		From(t.auditDBName + "." + t.auditLogsResourceTblName)

	var conds []string
	matchAll := false
	matchedAnySelector := false
	for _, sel := range fieldKeySelectors {
		if sel.FieldContext != telemetrytypes.FieldContextUnspecified && sel.FieldContext != telemetrytypes.FieldContextResource {
			continue
		}
		if sel.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && sel.FieldDataType != telemetrytypes.FieldDataTypeString {
			continue
		}
		matchedAnySelector = true
		if sel.SelectorMatchType == telemetrytypes.FieldSelectorMatchTypeExact {
			conds = append(conds, sb.E("tag_key", sel.Name))
		} else if sel.Name == "" {
			matchAll = true
		} else {
			conds = append(conds, sb.ILike("tag_key", "%"+clickhousesql.LikePattern(sel.Name)+"%"))
		}
	}
	if !matchedAnySelector {
		return nil, true, nil
	}
	if !matchAll && len(conds) > 0 {
		sb.Where(sb.Or(conds...))
	}
	sb.Limit(limit + 1)

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
	}
	defer rows.Close()

	var keys []*telemetrytypes.TelemetryFieldKey
	rowCount := 0
	for rows.Next() {
		rowCount++
		if rowCount > limit {
			break
		}
		var name string
		if err := rows.Scan(&name); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
		}
		if name == "" {
			continue
		}
		keys = append(keys, &telemetrytypes.TelemetryFieldKey{
			Name:          name,
			Signal:        telemetrytypes.SignalLogs,
			FieldContext:  telemetrytypes.FieldContextResource,
			FieldDataType: telemetrytypes.FieldDataTypeString,
		})
	}
	if err := rows.Err(); err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditKeys.Error())
	}

	return keys, rowCount <= limit, nil
}

func clickhouseJSONTypeToFieldDataType(chType string) telemetrytypes.FieldDataType {
	for {
		switch {
		case strings.HasPrefix(chType, "Nullable(") && strings.HasSuffix(chType, ")"):
			chType = chType[len("Nullable(") : len(chType)-1]
		case strings.HasPrefix(chType, "LowCardinality(") && strings.HasSuffix(chType, ")"):
			chType = chType[len("LowCardinality(") : len(chType)-1]
		default:
			switch chType {
			case "String":
				return telemetrytypes.FieldDataTypeString
			case "Bool":
				return telemetrytypes.FieldDataTypeBool
			case "Int8", "Int16", "Int32", "Int64",
				"UInt8", "UInt16", "UInt32", "UInt64",
				"Float32", "Float64":
				return telemetrytypes.FieldDataTypeNumber
			default:
				return telemetrytypes.FieldDataTypeString
			}
		}
	}
}

// appendStaticAuditKeys adds the matching intrinsic audit fields.
func appendStaticAuditKeys(keys []*telemetrytypes.TelemetryFieldKey, mapOfKeys map[string]*telemetrytypes.TelemetryFieldKey, fieldKeySelectors []*telemetrytypes.FieldKeySelector) []*telemetrytypes.TelemetryFieldKey {
	for _, field := range audittelemetryschema.IntrinsicFields {
		if !staticFieldMatchesAny(field, fieldKeySelectors) {
			continue
		}
		if _, added := mapOfKeys[field.Name+";"+field.FieldContext.StringValue()+";"+field.FieldDataType.StringValue()]; added {
			continue
		}
		keys = append(keys, &field)
	}

	return keys
}

func (t *telemetryMetaStore) getAuditFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal:  telemetrytypes.SignalLogs.StringValue(),
		instrumentationtypes.CodeNamespace:    "metadata",
		instrumentationtypes.CodeFunctionName: "getAuditFieldValues",
	})

	if fieldValueSelector.Name == "" {
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}

	limit := fieldValueSelector.Limit
	if limit == 0 {
		limit = 50
	}

	switch fieldValueSelector.FieldContext {
	case telemetrytypes.FieldContextLog:
		field, ok := audittelemetryschema.IntrinsicFields[fieldValueSelector.Name]
		if !ok || field.FieldContext != telemetrytypes.FieldContextLog {
			return &telemetrytypes.TelemetryFieldValues{}, true, nil
		}
		return t.getAuditIntrinsicFieldValues(ctx, fieldValueSelector, field, limit)
	case telemetrytypes.FieldContextScope:
		return t.getAuditScopeFieldValues(ctx, fieldValueSelector, limit)
	case telemetrytypes.FieldContextResource:
		return t.getAuditResourceFieldValues(ctx, fieldValueSelector, limit)
	case telemetrytypes.FieldContextAttribute:
		return t.getAuditAttributeFieldValues(ctx, fieldValueSelector, limit)
	case telemetrytypes.FieldContextUnspecified:
		if field, ok := audittelemetryschema.IntrinsicFields[fieldValueSelector.Name]; ok {
			if field.FieldContext == telemetrytypes.FieldContextScope {
				return t.getAuditScopeFieldValues(ctx, fieldValueSelector, limit)
			}
			return t.getAuditIntrinsicFieldValues(ctx, fieldValueSelector, field, limit)
		}

		resourceValues, resourceComplete, err := t.getAuditResourceFieldValues(ctx, fieldValueSelector, limit)
		if err != nil {
			return nil, false, err
		}
		attrValues, attrComplete, err := t.getAuditAttributeFieldValues(ctx, fieldValueSelector, limit)
		if err != nil {
			return nil, false, err
		}
		merged, mergeComplete := mergeFieldValues(limit, resourceValues, attrValues)
		return merged, resourceComplete && attrComplete && mergeComplete, nil
	default:
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}
}

func (t *telemetryMetaStore) getAuditIntrinsicFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, field telemetrytypes.TelemetryFieldKey, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	isNumeric := isAuditNumericFieldDataType(field.FieldDataType)
	if fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified {
		if isNumeric && !isAuditNumericFieldDataType(fieldValueSelector.FieldDataType) {
			return &telemetrytypes.TelemetryFieldValues{}, true, nil
		}
		if !isNumeric && fieldValueSelector.FieldDataType != field.FieldDataType {
			return &telemetrytypes.TelemetryFieldValues{}, true, nil
		}
	}

	colExpr := field.Name
	if field.Name == audittelemetryschema.BodyColumn {
		colExpr = audittelemetryschema.BodyColumn + ".message"
	}

	if isNumeric {
		sb := sqlbuilder.Select(fmt.Sprintf("DISTINCT toFloat64(%s)", colExpr)).
			From(t.auditDBName + "." + t.auditLogsTblName)
		if fieldValueSelector.Value != "" {
			sb.Where(sb.ILike(fmt.Sprintf("toString(%s)", colExpr), "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
		applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
		sb.Limit(limit + 1)
		return t.queryAuditNumberValues(ctx, sb, limit)
	}

	sb := sqlbuilder.Select("DISTINCT " + colExpr).
		From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(sb.NE(colExpr, ""))
	if fieldValueSelector.Value != "" {
		sb.Where(sb.ILike(colExpr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
	}
	applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
	sb.Limit(limit + 1)
	return t.queryAuditStringValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditScopeFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	if fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeString {
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}

	var rawPath, expr string
	isDynamic := false
	switch fieldValueSelector.Name {
	case "name", "scope.name":
		expr = audittelemetryschema.ScopeColumn + ".name"
	case "version", "scope.version":
		expr = audittelemetryschema.ScopeColumn + ".version"
	default:
		rawPath = fmt.Sprintf("%s.attributes.%s", audittelemetryschema.ScopeColumn, clickhousesql.Identifier(fieldValueSelector.Name))
		expr = rawPath + "::String"
		isDynamic = true
	}

	escapedExpr := sqlbuilder.Escape(expr)
	sb := sqlbuilder.Select("DISTINCT " + escapedExpr).From(t.auditDBName + "." + t.auditLogsTblName)
	if isDynamic {
		sb.Where(sqlbuilder.Escape(rawPath) + " IS NOT NULL")
	}
	sb.Where(escapedExpr + " <> ''")
	if fieldValueSelector.Value != "" {
		sb.Where(sb.ILike(expr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
	}
	applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
	sb.Limit(limit + 1)

	return t.queryAuditStringValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditResourceFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	if fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeUnspecified && fieldValueSelector.FieldDataType != telemetrytypes.FieldDataTypeString {
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}

	sb := sqlbuilder.NewSelectBuilder()
	extractExpr := func() string {
		return fmt.Sprintf("JSONExtractString(labels, %s)", sb.Var(fieldValueSelector.Name))
	}
	sb.Select("DISTINCT " + extractExpr() + " AS val").
		From(t.auditDBName + "." + t.auditLogsResourceTblName).
		Where(extractExpr() + " <> ''")

	if fieldValueSelector.Value != "" {
		sb.Where(fmt.Sprintf("LOWER(%s) LIKE LOWER(%s)", extractExpr(), sb.Var("%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%")))
	}
	if fieldValueSelector.StartUnixMilli > 0 {
		startSec := uint64(fieldValueSelector.StartUnixMilli) / 1000
		var startBucket uint64
		if startSec > querybuilder.BucketAdjustment {
			startBucket = startSec - querybuilder.BucketAdjustment
		}
		sb.Where(sb.GE("seen_at_ts_bucket_start", startBucket))
	}
	if fieldValueSelector.EndUnixMilli > 0 {
		endBucket := uint64(fieldValueSelector.EndUnixMilli) / 1000
		sb.Where(sb.LE("seen_at_ts_bucket_start", endBucket))
	}
	sb.Limit(limit + 1)

	return t.queryAuditStringValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditAttributeFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawPath := fmt.Sprintf("%s.%s", audittelemetryschema.AttributesColumn, clickhousesql.Identifier(fieldValueSelector.Name))
	rawStrExpr := rawPath + "::String"
	escapedPath := sqlbuilder.Escape(rawPath)
	strExpr := escapedPath + "::String"

	switch fieldValueSelector.FieldDataType {
	case telemetrytypes.FieldDataTypeString:
		sb := sqlbuilder.Select("DISTINCT " + strExpr).From(t.auditDBName + "." + t.auditLogsTblName)
		sb.Where(escapedPath+" IS NOT NULL", strExpr+" <> ''")
		if fieldValueSelector.Value != "" {
			sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
		applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
		sb.Limit(limit + 1)
		return t.queryAuditStringValues(ctx, sb, limit)

	case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
		rawNumExpr := fmt.Sprintf("toFloat64OrNull(%s)", rawStrExpr)
		numExpr := fmt.Sprintf("toFloat64OrNull(%s)", strExpr)
		sb := sqlbuilder.Select(fmt.Sprintf("DISTINCT assumeNotNull(%s)", numExpr)).From(t.auditDBName + "." + t.auditLogsTblName)
		sb.Where(numExpr + " IS NOT NULL")
		if fieldValueSelector.Value != "" {
			sb.Where(sb.ILike(fmt.Sprintf("toString(%s)", rawNumExpr), "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
		applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
		sb.Limit(limit + 1)
		return t.queryAuditNumberValues(ctx, sb, limit)

	case telemetrytypes.FieldDataTypeBool:
		sb := sqlbuilder.Select("DISTINCT " + strExpr).From(t.auditDBName + "." + t.auditLogsTblName)
		sb.Where(fmt.Sprintf("dynamicType(%s) = 'Bool'", escapedPath))
		if fieldValueSelector.Value != "" {
			sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
		applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
		sb.Limit(limit + 1)

		query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
		rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		defer rows.Close()

		values := &telemetrytypes.TelemetryFieldValues{}
		seenBool := make(map[bool]struct{})
		rowCount := 0
		for rows.Next() {
			rowCount++
			if rowCount > limit {
				break
			}
			var strVal string
			if err := rows.Scan(&strVal); err != nil {
				return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
			}
			boolVal, err := strconv.ParseBool(strVal)
			if err != nil {
				continue
			}
			if _, ok := seenBool[boolVal]; !ok {
				seenBool[boolVal] = struct{}{}
				values.BoolValues = append(values.BoolValues, boolVal)
			}
		}
		if err := rows.Err(); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		return values, rowCount <= limit, nil

	case telemetrytypes.FieldDataTypeUnspecified:
		sb := sqlbuilder.Select(fmt.Sprintf("DISTINCT dynamicType(%s)", escapedPath), strExpr).
			From(t.auditDBName + "." + t.auditLogsTblName)
		sb.Where(escapedPath+" IS NOT NULL", strExpr+" <> ''")
		if fieldValueSelector.Value != "" {
			sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
		}
		applyAuditLogTimeBounds(sb, fieldValueSelector.StartUnixMilli, fieldValueSelector.EndUnixMilli)
		sb.Limit(limit + 1)

		query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
		rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
		if err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		defer rows.Close()

		values := &telemetrytypes.TelemetryFieldValues{}
		seenStr := make(map[string]struct{})
		seenNum := make(map[float64]struct{})
		seenBool := make(map[bool]struct{})
		rowCount := 0
		for rows.Next() {
			rowCount++
			if rowCount > limit {
				break
			}
			var chType, strVal string
			if err := rows.Scan(&chType, &strVal); err != nil {
				return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
			}
			if strVal == "" {
				continue
			}
			switch clickhouseJSONTypeToFieldDataType(chType) {
			case telemetrytypes.FieldDataTypeBool:
				if boolVal, err := strconv.ParseBool(strVal); err == nil {
					if _, ok := seenBool[boolVal]; !ok {
						seenBool[boolVal] = struct{}{}
						values.BoolValues = append(values.BoolValues, boolVal)
					}
				}
			case telemetrytypes.FieldDataTypeNumber:
				if numVal, err := strconv.ParseFloat(strVal, 64); err == nil {
					if _, ok := seenNum[numVal]; !ok {
						seenNum[numVal] = struct{}{}
						values.NumberValues = append(values.NumberValues, numVal)
					}
				}
			default:
				if _, ok := seenStr[strVal]; !ok {
					seenStr[strVal] = struct{}{}
					values.StringValues = append(values.StringValues, strVal)
				}
			}
		}
		if err := rows.Err(); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		return values, rowCount <= limit, nil

	default:
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}
}

func (t *telemetryMetaStore) queryAuditStringValues(ctx context.Context, sb *sqlbuilder.SelectBuilder, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
	}
	defer rows.Close()

	values := &telemetrytypes.TelemetryFieldValues{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		if rowCount > limit {
			break
		}
		var strVal string
		if err := rows.Scan(&strVal); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		if strVal != "" {
			values.StringValues = append(values.StringValues, strVal)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
	}

	return values, rowCount <= limit, nil
}

func (t *telemetryMetaStore) queryAuditNumberValues(ctx context.Context, sb *sqlbuilder.SelectBuilder, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	rows, err := t.telemetrystore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
	}
	defer rows.Close()

	values := &telemetrytypes.TelemetryFieldValues{}
	rowCount := 0
	for rows.Next() {
		rowCount++
		if rowCount > limit {
			break
		}
		var numVal float64
		if err := rows.Scan(&numVal); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		values.NumberValues = append(values.NumberValues, numVal)
	}
	if err := rows.Err(); err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
	}

	return values, rowCount <= limit, nil
}

func applyAuditLogTimeBounds(sb *sqlbuilder.SelectBuilder, startUnixMilli, endUnixMilli int64) {
	if startUnixMilli > 0 {
		startNs := uint64(startUnixMilli) * 1_000_000
		startSec := uint64(startUnixMilli) / 1000
		var startBucket uint64
		if startSec > querybuilder.BucketAdjustment {
			startBucket = startSec - querybuilder.BucketAdjustment
		}
		sb.Where(
			sb.GE(audittelemetryschema.TimestampColumn, startNs),
			sb.GE(audittelemetryschema.TimestampBucketStartColumn, startBucket),
		)
	}
	if endUnixMilli > 0 {
		endNs := uint64(endUnixMilli) * 1_000_000
		endBucket := uint64(endUnixMilli) / 1000
		sb.Where(
			sb.L(audittelemetryschema.TimestampColumn, endNs),
			sb.LE(audittelemetryschema.TimestampBucketStartColumn, endBucket),
		)
	}
}

func isAuditNumericFieldDataType(dataType telemetrytypes.FieldDataType) bool {
	switch dataType {
	case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
		return true
	default:
		return false
	}
}
