import {
	DataShapeDTO,
	type DataViewDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import { mapPanelTypeToRequestType } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { toSharedSignal } from 'container/AIAssistant/pageContext/utils/signals';
import { foldAISlot } from 'lib/query/builderSlot';
import { isEqual } from 'lodash-es';
import type { ICompositeMetricQuery } from 'types/api/alerts/compositeQuery';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';
import type { DataSource } from 'types/common/queryBuilder';

import { buildAlertCompositeQuery } from './Footer/utils';

function toQueryEnvelopes(query: Query): ICompositeMetricQuery['queries'] {
	return buildAlertCompositeQuery(query).queries;
}

/** Compares the queries as the backend receives them. */
export function hasAlertQueryChanged(saved: Query, shown: Query): boolean {
	return !isEqual(toQueryEnvelopes(saved), toQueryEnvelopes(shown));
}

function toSignal(authoredQuery: Query): DataSource | undefined {
	const query = foldAISlot(authoredQuery);
	if (query.queryType !== EQueryType.QUERY_BUILDER) {
		return undefined;
	}
	return toSharedSignal(
		query.builder.queryData.map(({ dataSource }) => dataSource),
	);
}

/** The alert's chart, with its query as the rule saves it. */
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
