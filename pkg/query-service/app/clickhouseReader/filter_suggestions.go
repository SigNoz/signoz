// Clickhouse reader methods for powering QB filter suggestions
package clickhouseReader

import (
	"context"
	"database/sql"
	"fmt"
	"slices"
	"strings"

	"github.com/SigNoz/signoz-otel-collector/utils/fingerprint"
	errorsV2 "github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/query-service/model"
	v3 "github.com/SigNoz/signoz/pkg/query-service/model/v3"
)

// Get up to `limit` values seen for each attribute in `attributes`
// Returns a slice of slices where the ith slice has values for ith entry in `attributes`
func (r *ClickHouseReader) getValuesForLogAttributes(
	ctx context.Context, attributes []v3.AttributeKey, limit uint64,
) ([][]any, *model.ApiError) {
	/*
		The query used here needs to be as cheap as possible, and while uncommon, it is possible for
		a tag to have 100s of millions of values (eg: message, request_id)

		Construct a query to UNION the result of querying first `limit` values for each attribute. For example:
		```
			select * from (
				(
					select tag_key, string_value, number_value
					from signoz_logs.distributed_tag_attributes_v2
					where tag_key = $1 and (
						string_value != '' or number_value is not null
					)
					limit 2
				) UNION DISTINCT (
					select tag_key, string_value, number_value
					from signoz_logs.distributed_tag_attributes_v2
					where tag_key = $2 and (
						string_value != '' or number_value is not null
					)
					limit 2
				)
			) settings max_threads=2
		```
		Since tag_attributes table uses ReplacingMergeTree, the values would be distinct and no order by
		is being used to ensure the `limit` clause minimizes the amount of data scanned.
	*/

	if len(attributes) > 10 {
		r.logger.ErrorContext(ctx, "log attribute values requested for too many attributes. This can lead to slow and costly queries", "count", len(attributes))
		attributes = attributes[:10]
	}

	tagQueries := []string{}
	tagKeyQueryArgs := []any{}
	for idx, attrib := range attributes {
		tagQueries = append(tagQueries, fmt.Sprintf(`(
			select tag_key, string_value, number_value
			from %s.%s
			where tag_key = $%d and (
				string_value != '' or number_value is not null
			) and tag_type != 'logfield'
			limit %d
		)`, r.logsDB, r.logsTagAttributeTableV2, idx+1, limit))

		tagKeyQueryArgs = append(tagKeyQueryArgs, attrib.Key)
	}

	query := fmt.Sprintf(`select * from (
		%s
	) settings max_threads=2`, strings.Join(tagQueries, " UNION DISTINCT "))

	rows, err := r.db.Query(ctx, query, tagKeyQueryArgs...)
	if err != nil {
		r.logger.ErrorContext(ctx, "couldn't query attrib values for suggestions", errorsV2.Attr(err))
		return nil, model.InternalError(fmt.Errorf(
			"couldn't query attrib values for suggestions: %w", err,
		))
	}
	defer rows.Close()

	result := make([][]any, len(attributes))

	// Helper for getting hold of the result slice to append to for each scanned row
	resultIdxForAttrib := func(key string, dataType v3.AttributeKeyDataType) int {
		return slices.IndexFunc(attributes, func(attrib v3.AttributeKey) bool {
			return attrib.Key == key && attrib.DataType == dataType
		})
	}

	// Scan rows and append to result
	for rows.Next() {
		var tagKey string
		var stringValue string
		var float64Value sql.NullFloat64

		err := rows.Scan(
			&tagKey, &stringValue, &float64Value,
		)
		if err != nil {
			return nil, model.InternalError(fmt.Errorf(
				"couldn't scan attrib value rows: %w", err,
			))
		}

		if len(stringValue) > 0 {
			attrResultIdx := resultIdxForAttrib(tagKey, v3.AttributeKeyDataTypeString)
			if attrResultIdx >= 0 {
				result[attrResultIdx] = append(result[attrResultIdx], stringValue)
			}

		} else if float64Value.Valid {
			attrResultIdx := resultIdxForAttrib(tagKey, v3.AttributeKeyDataTypeFloat64)
			if attrResultIdx >= 0 {
				result[attrResultIdx] = append(result[attrResultIdx], float64Value.Float64)
			}
		}
	}

	if err := rows.Err(); err != nil {
		return nil, model.InternalError(fmt.Errorf(
			"couldn't scan attrib value rows: %w", err,
		))
	}

	return result, nil
}

var attribRanker = newRankingStrategy()

func newRankingStrategy() attribRankingStrategy {
	// Some special resource attributes should get ranked above all others.
	interestingResourceAttrsInDescRank := []string{
		"service", "service.name", "env", "k8s.namespace.name",
	}

	// Synonyms of interesting attributes should come next
	resourceHierarchy := fingerprint.ResourceHierarchy()
	for _, attr := range []string{
		"service.name",
		"deployment.environment",
		"k8s.namespace.name",
		"k8s.pod.name",
		"k8s.container.name",
		"k8s.node.name",
	} {
		interestingResourceAttrsInDescRank = append(
			interestingResourceAttrsInDescRank, resourceHierarchy.Synonyms(attr)...,
		)
	}

	interestingResourceAttrsInAscRank := interestingResourceAttrsInDescRank[:]
	slices.Reverse(interestingResourceAttrsInAscRank)

	return attribRankingStrategy{
		interestingResourceAttrsInAscRank: interestingResourceAttrsInAscRank,
	}
}

type attribRankingStrategy struct {
	interestingResourceAttrsInAscRank []string
}

// The higher the score, the higher the rank
func (s *attribRankingStrategy) score(attrib v3.AttributeKey) int {
	if attrib.Type == v3.AttributeKeyTypeResource {
		// 3 + (-1) if attrib.Key is not an interesting resource attribute
		return 3 + slices.Index(s.interestingResourceAttrsInAscRank, attrib.Key)
	}

	if attrib.Type == v3.AttributeKeyTypeTag {
		return 1
	}

	return 0
}

func (s *attribRankingStrategy) sort(attribKeys []v3.AttributeKey) {
	slices.SortFunc(attribKeys, func(a v3.AttributeKey, b v3.AttributeKey) int {
		// To sort in descending order of score the return value must be negative when a > b
		return s.score(b) - s.score(a)
	})
}
