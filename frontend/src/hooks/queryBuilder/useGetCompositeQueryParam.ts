import { useMemo } from 'react';
import {
	convertAggregationToExpression,
	convertFiltersToExpressionWithExistingQuery,
	convertHavingToExpression,
} from 'components/QueryBuilderV2/utils';
import useUrlQuery from 'hooks/useUrlQuery';
import { deserialize } from 'lib/compositeQuery/serializer';
import { useAppLocation } from 'lib/router/useAppLocation';
import { isPlainObject } from 'lodash-es';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { IBuilderQuery, Query } from 'types/api/queryBuilder/queryBuilderData';

import {
	NormalizedQuery,
	normalizeCompositeQuery,
} from './normalizeCompositeQuery';

function toExpressionQuery(query: IBuilderQuery): IBuilderQuery {
	const existingExpression = query.filter?.expression || '';
	const convertedQuery = { ...query };

	const convertedFilter = convertFiltersToExpressionWithExistingQuery(
		query.filters || { items: [], op: 'AND' },
		existingExpression,
	);
	convertedQuery.filter = convertedFilter.filter;
	convertedQuery.filters = convertedFilter.filters;

	// Convert having if needed
	if (Array.isArray(query.having)) {
		const convertedHaving = convertHavingToExpression(
			query.having.filter(isPlainObject),
		);
		convertedQuery.having = convertedHaving;
	}

	// Convert aggregation if needed
	if (!query.aggregations && query.aggregateOperator) {
		const convertedAggregation = convertAggregationToExpression({
			aggregateOperator: query.aggregateOperator,
			aggregateAttribute: query.aggregateAttribute as BaseAutocompleteData,
			dataSource: query.dataSource,
			timeAggregation: query.timeAggregation,
			spaceAggregation: query.spaceAggregation,
			reduceTo: query.reduceTo,
			temporality: query.temporality,
		}) as any; // Type assertion to handle union type
		convertedQuery.aggregations = convertedAggregation;
	}
	return convertedQuery;
}

export const useNormalizedCompositeQueryParam = (): NormalizedQuery | null => {
	const urlQuery = useUrlQuery();
	const { pathname } = useAppLocation();

	return useMemo(() => {
		let parsedCompositeQuery: Query | null = null;
		let changed = false;

		try {
			const urlCompositeQuery = deserialize(urlQuery);
			if (!urlCompositeQuery) {
				return null;
			}

			({ query: parsedCompositeQuery, changed } = normalizeCompositeQuery(
				urlCompositeQuery,
				pathname,
			));

			// Convert old format to new format in every builder slot
			[
				parsedCompositeQuery?.builder,
				parsedCompositeQuery?.builder_ai_query,
			].forEach((builder) => {
				if (builder?.queryData) {
					builder.queryData = builder.queryData.map(toExpressionQuery);
				}
			});
		} catch (e) {
			parsedCompositeQuery = null;
		}

		return parsedCompositeQuery ? { query: parsedCompositeQuery, changed } : null;
	}, [urlQuery, pathname]);
};

export const useGetCompositeQueryParam = (): Query | null =>
	useNormalizedCompositeQueryParam()?.query ?? null;
