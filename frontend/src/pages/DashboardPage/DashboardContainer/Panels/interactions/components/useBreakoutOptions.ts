import { useMemo } from 'react';
import { useGetFieldsKeys } from 'api/generated/services/fields';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import type { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { fieldDataTypeToDataType } from 'utils/fieldDataType';

import type { UseBreakoutOptionsReturn } from '../types';

/** The attributes matching `searchText` that the query can be grouped by, minus those it already is. */
export function useBreakoutOptions(
	queryData: IBuilderQuery,
	searchText: string,
): UseBreakoutOptionsReturn {
	const aggregation = queryData.aggregations?.[0];
	const metricName =
		(aggregation && 'metricName' in aggregation && aggregation.metricName) ||
		queryData.aggregateAttribute?.key ||
		undefined;

	const { data, isFetching, isError } = useGetFieldsKeys({
		signal: TelemetrytypesSignalDTO[queryData.dataSource],
		searchText,
		metricName,
	});

	const options = useMemo((): BreakoutAttributeType[] => {
		const grouped = new Set((queryData.groupBy ?? []).map((item) => item.key));
		return Object.values(data?.data.keys ?? {})
			.flat()
			.map((key) => ({
				key: key.name,
				dataType: fieldDataTypeToDataType(key.fieldDataType),
				type: '',
			}))
			.filter((item) => !grouped.has(item.key));
	}, [data, queryData.groupBy]);

	return { options, isFetching, isError };
}
