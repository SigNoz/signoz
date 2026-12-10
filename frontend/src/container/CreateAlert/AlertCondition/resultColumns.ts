import { createAggregation } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { extractQueryNamesFromExpression } from 'container/WidgetCard/utils';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { uniq } from 'lodash-es';
import type { AggregationView } from 'pages/DashboardPage/DashboardContainer/queryV5/prepareScalarTables';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

export interface ResultColumnOption {
	value: string;
	label: string;
}

// The value is the column name the query range API gives the merged table: a group-by
// key, an aggregation alias, __result_N for an unaliased aggregation, __result for a
// formula. The label names the query, as the table header does.
export function deriveResultColumns(query: Query): ResultColumnOption[] {
	const { queryData, queryFormulas } = getActiveBuilder(query);
	const enabledQueries = queryData.filter(
		(builderQuery) => !builderQuery.disabled,
	);
	const enabledFormulas = queryFormulas.filter((formula) => !formula.disabled);

	// a formula's rows carry the group-by keys of its inputs, hidden or not
	const formulaInputs = enabledFormulas.flatMap((formula) =>
		extractQueryNamesFromExpression(formula.expression),
	);
	const groups = uniq(
		queryData
			.filter(
				(builderQuery) =>
					!builderQuery.disabled || formulaInputs.includes(builderQuery.queryName),
			)
			.flatMap((builderQuery) =>
				(builderQuery.groupBy || []).map(({ key }) => key),
			),
	);

	// queries that leave an aggregation unaliased share its __result_N column
	const labelsByColumn = new Map<string, string[]>();
	for (const builderQuery of enabledQueries) {
		const aggregations = createAggregation(builderQuery);
		aggregations.forEach((aggregation, index) => {
			const { alias, expression = '' } = aggregation as AggregationView;
			const label =
				aggregations.length > 1
					? `${builderQuery.queryName}.${expression}`
					: builderQuery.queryName;
			const column = alias || `__result_${index}`;
			labelsByColumn.set(column, [
				...(labelsByColumn.get(column) || []),
				alias || label,
			]);
		});
	}
	for (const formula of enabledFormulas) {
		labelsByColumn.set('__result', [
			...(labelsByColumn.get('__result') || []),
			formula.queryName,
		]);
	}

	return [
		...groups.map((group) => ({ value: group, label: group })),
		...[...labelsByColumn].map(([value, labels]) => ({
			value,
			label: labels.join(', '),
		})),
	];
}
