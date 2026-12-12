import {
	DataShapeDTO,
	type DataViewDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { mapPanelTypeToRequestType } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { mapCompositeQueryFromQuery } from 'lib/newQueryBuilder/queryBuilderMappers/mapCompositeQueryFromQuery';
import { isEqual } from 'lodash-es';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

type QueryEnvelopes = ReturnType<typeof mapCompositeQueryFromQuery>['queries'];

function toQueryEnvelopes(query: Query): QueryEnvelopes {
	return mapCompositeQueryFromQuery(query, PANEL_TYPES.TIME_SERIES).queries;
}

/** Compares the queries as the backend receives them. */
export function hasAlertQueryChanged(saved: Query, shown: Query): boolean {
	return !isEqual(toQueryEnvelopes(saved), toQueryEnvelopes(shown));
}

function toSignal(query: Query): string | undefined {
	if (query.queryType !== EQueryType.QUERY_BUILDER) {
		return undefined;
	}
	const signals = new Set(
		query.builder.queryData.map(({ dataSource }) => dataSource),
	);
	return signals.size === 1 ? [...signals][0] : undefined;
}

/** The alert's chart as the preview ran it. */
export function toAlertQueryView(query: Query, unit?: string): DataViewDTO {
	return {
		key: KnownDataViewKeyDTO.alert_query,
		shape: DataShapeDTO.timeseries,
		signal: toSignal(query),
		unit: unit || undefined,
		focused: true,
		query: {
			compositeQuery: { queries: toQueryEnvelopes(query) },
			requestType: mapPanelTypeToRequestType(PANEL_TYPES.TIME_SERIES),
		},
	};
}
