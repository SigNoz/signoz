import { useMemo } from 'react';
import { useGetFieldsKeys } from 'api/generated/services/fields';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import type { BreakoutAttributeType } from 'container/QueryTable/Drilldown/types';
import { uniqBy } from 'lodash-es';
import type { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { QUERY_SOURCE_TO_FIELD_SOURCE } from 'types/common/queryBuilder';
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
		source: QUERY_SOURCE_TO_FIELD_SOURCE[queryData.source ?? ''],
		searchText,
		metricName,
	});

	const options = useMemo((): BreakoutAttributeType[] => {
		const grouped = new Set((queryData.groupBy ?? []).map((item) => item.key));
		// One name can come back as both a resource and an attribute.
		return uniqBy(Object.values(data?.data.keys ?? {}).flat(), 'name')
			.map((key) => ({
				key: key.name,
				dataType: fieldDataTypeToDataType(key.fieldDataType),
				type: '',
			}))
			.filter((item) => !grouped.has(item.key));
	}, [data, queryData.groupBy]);

	return { options, isFetching, isError };
}
