import { OptionFormatTypes } from 'constants/optionsFormatTypes';
import {
	initialQueriesMap,
	initialQueryBuilderFormValuesMap,
} from 'constants/queryBuilder';
import { ORDERBY_FILTERS } from 'container/QueryBuilder/filters/OrderByFilter/config';
import { IBuilderQuery, Query } from 'types/api/queryBuilder/queryBuilderData';
import { LogsAggregatorOperator } from 'types/common/queryBuilder';

import type { LogsFormatItem } from './types';

export const defaultLiveQueryDataConfig: Partial<IBuilderQuery> = {
	aggregateOperator: LogsAggregatorOperator.NOOP,
	disabled: true,
	pageSize: 10,
	orderBy: [{ columnName: 'timestamp', order: ORDERBY_FILTERS.DESC }],
};

type GetDefaultCompositeQueryParams = {
	query: Query;
	initialQueryData: IBuilderQuery;
	customQueryData?: Partial<IBuilderQuery>;
};

export const constructCompositeQuery = ({
	query,
	initialQueryData,
	customQueryData,
}: GetDefaultCompositeQueryParams): Query => ({
	...query,
	builder: {
		...query?.builder,
		queryData: query?.builder?.queryData?.map((item) => ({
			...initialQueryData,
			...item,
			...customQueryData,
		})),
	},
});

export const liveLogsCompositeQuery = constructCompositeQuery({
	query: initialQueriesMap.logs,
	initialQueryData: initialQueryBuilderFormValuesMap.logs,
	customQueryData: defaultLiveQueryDataConfig,
});

export const LIVE_LOGS_FORMAT_ITEMS: LogsFormatItem[] = [
	{
		key: OptionFormatTypes.RAW,
		label: 'Raw',
		data: {
			title: 'max lines per row',
		},
	},
	{
		key: OptionFormatTypes.LIST,
		label: 'Default',
	},
	{
		key: OptionFormatTypes.TABLE,
		label: 'Column',
		data: {
			title: 'columns',
		},
	},
];
