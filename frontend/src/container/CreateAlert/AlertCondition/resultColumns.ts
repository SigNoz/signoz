import { extractQueryNamesFromExpression } from 'container/WidgetCard/utils';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { IBuilderQuery, Query } from 'types/api/queryBuilder/queryBuilderData';

export interface ResultColumnOption {
	value: string;
	label: string;
}

// The value is the column name the query range API gives the merged table: a group-by
// key, an aggregation alias, __result_N for an unaliased aggregation, __result for a
// formula. The label names the query, as the table header does.
export function deriveResultColumns(query: Query): ResultColumnOption[] {
	const { queryData, queryFormulas } = getActiveBuilder(query);
	const groups: string[] = [];
	const labelsByAggregation = new Map<string, string[]>();

	const addGroups = (builderQuery: IBuilderQuery): void => {
		builderQuery.groupBy?.forEach(({ key }) => {
			if (!groups.includes(key)) {
				groups.push(key);
			}
		});
	};
	const addAggregation = (value: string, label: string): void => {
		labelsByAggregation.set(value, [
			...(labelsByAggregation.get(value) || []),
			label,
		]);
	};

	queryData
		.filter((builderQuery) => !builderQuery.disabled)
		.forEach((builderQuery) => {
			addGroups(builderQuery);
			const aggregations = builderQuery.aggregations || [];
			if (aggregations.length === 0) {
				addAggregation('__result_0', builderQuery.queryName);
				return;
			}
			aggregations.forEach((aggregation, index) => {
				const alias = 'alias' in aggregation ? aggregation.alias : undefined;
				const expression =
					'expression' in aggregation ? aggregation.expression : '';
				const label =
					aggregations.length > 1
						? `${builderQuery.queryName}.${expression}`
						: builderQuery.queryName;
				addAggregation(alias || `__result_${index}`, alias || label);
			});
		});

	queryFormulas
		.filter((formula) => !formula.disabled)
		.forEach((formula) => {
			// a formula's rows carry the group-by keys of its inputs, hidden or not
			extractQueryNamesFromExpression(formula.expression).forEach((name) => {
				const input = queryData.find(
					(builderQuery) => builderQuery.queryName === name,
				);
				if (input) {
					addGroups(input);
				}
			});
			addAggregation('__result', formula.queryName);
		});

	return [
		...groups.map((group) => ({ value: group, label: group })),
		...[...labelsByAggregation].map(([value, labels]) => ({
			value,
			label: labels.join(', '),
		})),
	];
}
