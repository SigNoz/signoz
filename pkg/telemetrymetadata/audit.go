package telemetrymetadata

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/audittelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/ctxtypes"
	"github.com/SigNoz/signoz/pkg/types/instrumentationtypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	auditLookbackWindow = 30 * 24 * time.Hour

	auditScalarDynamicTypesSQL = "'String', 'Bool', 'Int8', 'Int16', 'Int32', 'Int64', 'UInt8', 'UInt16', 'UInt32', 'UInt64', 'Float32', 'Float64'"
)

type auditTimeBounds struct {
	startNs     uint64
	startBucket uint64
	endNs       uint64
	endBucket   uint64
	hasEnd      bool
}

func (t *telemetryMetaStore) getAuditKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector, useSelectorBounds bool) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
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

	bounds := t.auditKeyBounds(fieldKeySelectors, useSelectorBounds)

	jsonKeys, err := t.getAuditJSONPathKeys(ctx, queryAttributes, queryScope, bounds)
	if err != nil {
		return nil, false, err
	}

	var resourceKeys []*telemetrytypes.TelemetryFieldKey
	resourceComplete := true
	if queryResource {
		resourceKeys, resourceComplete, err = t.getAuditResourceKeys(ctx, fieldKeySelectors, limit, bounds)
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

func (t *telemetryMetaStore) getAuditJSONPathKeys(ctx context.Context, queryAttributes, queryScope bool, bounds auditTimeBounds) ([]*telemetrytypes.TelemetryFieldKey, error) {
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
	bounds.applyToLogs(sb)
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
				dataType, ok := clickhouseJSONTypeToFieldDataType(chType)
				if !ok {
					continue
				}
				if _, seen := seenTypes[dataType]; seen {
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

func (t *telemetryMetaStore) getAuditResourceKeys(ctx context.Context, fieldKeySelectors []*telemetrytypes.FieldKeySelector, limit int, bounds auditTimeBounds) ([]*telemetrytypes.TelemetryFieldKey, bool, error) {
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
	bounds.applyToResource(sb)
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

func clickhouseJSONTypeToFieldDataType(chType string) (telemetrytypes.FieldDataType, bool) {
	for {
		switch {
		case strings.HasPrefix(chType, "Nullable(") && strings.HasSuffix(chType, ")"):
			chType = chType[len("Nullable(") : len(chType)-1]
		case strings.HasPrefix(chType, "LowCardinality(") && strings.HasSuffix(chType, ")"):
			chType = chType[len("LowCardinality(") : len(chType)-1]
		default:
			switch chType {
			case "String":
				return telemetrytypes.FieldDataTypeString, true
			case "Bool":
				return telemetrytypes.FieldDataTypeBool, true
			case "Int8", "Int16", "Int32", "Int64",
				"UInt8", "UInt16", "UInt32", "UInt64",
				"Float32", "Float64":
				return telemetrytypes.FieldDataTypeNumber, true
			default:
				return telemetrytypes.FieldDataTypeUnspecified, false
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
		t.applyAuditLogLookback(sb)
		sb.Limit(limit + 1)
		return t.queryAuditNumberValues(ctx, sb, limit)
	}

	sb := sqlbuilder.Select("DISTINCT " + colExpr).
		From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(sb.NE(colExpr, ""))
	if fieldValueSelector.Value != "" {
		sb.Where(sb.ILike(colExpr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
	}
	t.applyAuditLogLookback(sb)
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
		sb.Where(fmt.Sprintf("dynamicType(%s) = 'String'", sqlbuilder.Escape(rawPath)))
	}
	sb.Where(escapedExpr + " <> ''")
	if fieldValueSelector.Value != "" {
		sb.Where(sb.ILike(expr, "%"+clickhousesql.LikePattern(fieldValueSelector.Value)+"%"))
	}
	t.applyAuditLogLookback(sb)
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
	t.applyAuditResourceLookback(sb)
	sb.Limit(limit + 1)

	return t.queryAuditStringValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditAttributeFieldValues(ctx context.Context, fieldValueSelector *telemetrytypes.FieldValueSelector, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawPath := fmt.Sprintf("%s.%s", audittelemetryschema.AttributesColumn, clickhousesql.Identifier(fieldValueSelector.Name))
	escapedPath := sqlbuilder.Escape(rawPath)

	switch fieldValueSelector.FieldDataType {
	case telemetrytypes.FieldDataTypeString:
		return t.getAuditStringAttributeFieldValues(ctx, rawPath, escapedPath, fieldValueSelector.Value, limit)
	case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
		return t.getAuditNumberAttributeFieldValues(ctx, rawPath, escapedPath, fieldValueSelector.Value, limit)
	case telemetrytypes.FieldDataTypeBool:
		return t.getAuditBoolAttributeFieldValues(ctx, rawPath, escapedPath, fieldValueSelector.Value, limit)
	case telemetrytypes.FieldDataTypeUnspecified:
		return t.getAuditUnspecifiedAttributeFieldValues(ctx, rawPath, escapedPath, fieldValueSelector.Value, limit)
	default:
		return &telemetrytypes.TelemetryFieldValues{}, true, nil
	}
}

func (t *telemetryMetaStore) getAuditStringAttributeFieldValues(ctx context.Context, rawPath, escapedPath, searchValue string, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawStrExpr := rawPath + "::String"
	strExpr := escapedPath + "::String"

	sb := sqlbuilder.Select("DISTINCT " + strExpr).From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(fmt.Sprintf("dynamicType(%s) = 'String'", escapedPath), strExpr+" <> ''")
	if searchValue != "" {
		sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(searchValue)+"%"))
	}
	t.applyAuditLogLookback(sb)
	sb.Limit(limit + 1)

	return t.queryAuditStringValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditNumberAttributeFieldValues(ctx context.Context, rawPath, escapedPath, searchValue string, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawNumExpr := fmt.Sprintf("toFloat64OrNull(%s::String)", rawPath)
	numExpr := fmt.Sprintf("toFloat64OrNull(%s::String)", escapedPath)

	sb := sqlbuilder.Select(fmt.Sprintf("DISTINCT assumeNotNull(%s)", numExpr)).From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(numExpr + " IS NOT NULL")
	if searchValue != "" {
		sb.Where(sb.ILike(fmt.Sprintf("toString(%s)", rawNumExpr), "%"+clickhousesql.LikePattern(searchValue)+"%"))
	}
	t.applyAuditLogLookback(sb)
	sb.Limit(limit + 1)

	return t.queryAuditNumberValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditBoolAttributeFieldValues(ctx context.Context, rawPath, escapedPath, searchValue string, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawStrExpr := rawPath + "::String"
	strExpr := escapedPath + "::String"

	sb := sqlbuilder.Select("DISTINCT " + strExpr).From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(fmt.Sprintf("dynamicType(%s) = 'Bool'", escapedPath))
	if searchValue != "" {
		sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(searchValue)+"%"))
	}
	t.applyAuditLogLookback(sb)
	sb.Limit(limit + 1)

	return t.queryAuditBoolValues(ctx, sb, limit)
}

func (t *telemetryMetaStore) getAuditUnspecifiedAttributeFieldValues(ctx context.Context, rawPath, escapedPath, searchValue string, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
	rawStrExpr := rawPath + "::String"
	strExpr := escapedPath + "::String"

	sb := sqlbuilder.Select(fmt.Sprintf("DISTINCT dynamicType(%s)", escapedPath), strExpr).
		From(t.auditDBName + "." + t.auditLogsTblName)
	sb.Where(fmt.Sprintf("dynamicType(%s) IN (%s)", escapedPath, auditScalarDynamicTypesSQL), strExpr+" <> ''")
	if searchValue != "" {
		sb.Where(sb.ILike(rawStrExpr, "%"+clickhousesql.LikePattern(searchValue)+"%"))
	}
	t.applyAuditLogLookback(sb)
	sb.Limit(limit + 1)

	return t.queryAuditDynamicValues(ctx, sb, limit)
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

func (t *telemetryMetaStore) queryAuditBoolValues(ctx context.Context, sb *sqlbuilder.SelectBuilder, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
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
}

func (t *telemetryMetaStore) queryAuditDynamicValues(ctx context.Context, sb *sqlbuilder.SelectBuilder, limit int) (*telemetrytypes.TelemetryFieldValues, bool, error) {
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
		var dynamicType, strVal string
		if err := rows.Scan(&dynamicType, &strVal); err != nil {
			return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
		}
		if strVal == "" {
			continue
		}
		dataType, ok := clickhouseJSONTypeToFieldDataType(dynamicType)
		if !ok {
			continue
		}
		switch dataType {
		case telemetrytypes.FieldDataTypeBool:
			if boolVal, err := strconv.ParseBool(strVal); err == nil {
				if _, seen := seenBool[boolVal]; !seen {
					seenBool[boolVal] = struct{}{}
					values.BoolValues = append(values.BoolValues, boolVal)
				}
			}
		case telemetrytypes.FieldDataTypeNumber:
			if numVal, err := strconv.ParseFloat(strVal, 64); err == nil {
				if _, seen := seenNum[numVal]; !seen {
					seenNum[numVal] = struct{}{}
					values.NumberValues = append(values.NumberValues, numVal)
				}
			}
		case telemetrytypes.FieldDataTypeString:
			if _, seen := seenStr[strVal]; !seen {
				seenStr[strVal] = struct{}{}
				values.StringValues = append(values.StringValues, strVal)
			}
		}
	}
	if err := rows.Err(); err != nil {
		return nil, false, errors.Wrap(err, errors.TypeInternal, errors.CodeInternal, ErrFailedToGetAuditValues.Error())
	}

	return values, rowCount <= limit, nil
}

func (t *telemetryMetaStore) auditLookbackBounds() auditTimeBounds {
	nowFn := t.now
	if nowFn == nil {
		nowFn = time.Now
	}
	cutoff := nowFn().Add(-auditLookbackWindow)
	return auditTimeBoundsFromCutoffs(cutoff.UnixMilli(), 0)
}

func (t *telemetryMetaStore) auditKeyBounds(fieldKeySelectors []*telemetrytypes.FieldKeySelector, useSelectorBounds bool) auditTimeBounds {
	if !useSelectorBounds {
		return t.auditLookbackBounds()
	}

	var minStart, maxEnd int64
	for _, sel := range fieldKeySelectors {
		if sel.StartUnixMilli > 0 && (minStart == 0 || sel.StartUnixMilli < minStart) {
			minStart = sel.StartUnixMilli
		}
		if sel.EndUnixMilli > maxEnd {
			maxEnd = sel.EndUnixMilli
		}
	}

	if minStart == 0 && maxEnd == 0 {
		return t.auditLookbackBounds()
	}
	if minStart == 0 {
		cutoff := time.UnixMilli(maxEnd).Add(-auditLookbackWindow).UnixMilli()
		if cutoff > 0 {
			minStart = cutoff
		}
	}

	return auditTimeBoundsFromCutoffs(minStart, maxEnd)
}

func auditTimeBoundsFromCutoffs(startUnixMilli, endUnixMilli int64) auditTimeBounds {
	var bounds auditTimeBounds
	if startUnixMilli > 0 {
		bounds.startNs = uint64(startUnixMilli) * uint64(time.Millisecond)
		startSec := uint64(startUnixMilli) / 1000
		if startSec > querybuilder.BucketAdjustment {
			bounds.startBucket = startSec - querybuilder.BucketAdjustment
		}
	}
	if endUnixMilli > 0 {
		bounds.hasEnd = true
		bounds.endNs = uint64(endUnixMilli) * uint64(time.Millisecond)
		bounds.endBucket = uint64(endUnixMilli) / 1000
	}
	return bounds
}

func (bounds auditTimeBounds) applyToLogs(sb *sqlbuilder.SelectBuilder) {
	sb.Where(
		sb.GE(audittelemetryschema.TimestampColumn, bounds.startNs),
		sb.GE(audittelemetryschema.TimestampBucketStartColumn, bounds.startBucket),
	)
	if bounds.hasEnd {
		sb.Where(
			sb.LE(audittelemetryschema.TimestampColumn, bounds.endNs),
			sb.LE(audittelemetryschema.TimestampBucketStartColumn, bounds.endBucket),
		)
	}
}

func (bounds auditTimeBounds) applyToResource(sb *sqlbuilder.SelectBuilder) {
	sb.Where(sb.GE("seen_at_ts_bucket_start", bounds.startBucket))
	if bounds.hasEnd {
		sb.Where(sb.LE("seen_at_ts_bucket_start", bounds.endBucket))
	}
}

func (t *telemetryMetaStore) applyAuditLogLookback(sb *sqlbuilder.SelectBuilder) {
	t.auditLookbackBounds().applyToLogs(sb)
}

func (t *telemetryMetaStore) applyAuditResourceLookback(sb *sqlbuilder.SelectBuilder) {
	t.auditLookbackBounds().applyToResource(sb)
}

func isAuditNumericFieldDataType(dataType telemetrytypes.FieldDataType) bool {
	switch dataType {
	case telemetrytypes.FieldDataTypeNumber, telemetrytypes.FieldDataTypeInt64, telemetrytypes.FieldDataTypeFloat64:
		return true
	default:
		return false
	}
}
