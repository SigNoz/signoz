import { useMemo } from 'react';
import { useQuery } from 'react-query';
import { getKeySuggestions } from 'api/querySuggestions/getKeySuggestions';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import type { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import type { MetricAggregation } from 'types/api/v5/queryRange';
import { fieldDataTypeToDataType } from 'utils/fieldDataType';

interface UseBreakoutOptionsResult {
	options: BreakoutAttributeType[];
	isFetching: boolean;
}

/** The attributes matching `searchText` that the query can be grouped by, minus those it already is. */
export function useBreakoutOptions(
	queryData: IBuilderQuery,
	searchText: string,
): UseBreakoutOptionsResult {
	const metricName =
		(queryData.aggregations?.[0] as MetricAggregation | undefined)?.metricName ||
		queryData.aggregateAttribute?.key;

	const { data, isFetching } = useQuery(
		['keySuggestions', queryData.dataSource, searchText, metricName],
		() =>
			getKeySuggestions({
				signal: queryData.dataSource,
				searchText,
				metricName,
			}),
	);

	const options = useMemo((): BreakoutAttributeType[] => {
		const grouped = new Set((queryData.groupBy ?? []).map((item) => item.key));
		return Object.values(data?.data?.data?.keys ?? {})
			.flat()
			.map((key) => ({
				key: key.name,
				dataType: fieldDataTypeToDataType(key.fieldDataType),
				type: '',
			}))
			.filter((item) => !grouped.has(item.key));
	}, [data, queryData.groupBy]);

	return { options, isFetching };
}
