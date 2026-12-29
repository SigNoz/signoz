import {
	DataShapeDTO,
	type DataViewDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import { mapPanelTypeToRequestType } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { toSharedSignal } from 'container/AIAssistant/pageContext/utils/signals';
import { foldAISlot } from 'lib/query/builderSlot';
import { isEqual } from 'lodash-es';
import type { ICompositeMetricQuery } from 'types/api/alerts/compositeQuery';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';
import { DATA_SOURCE_TO_SIGNAL } from 'types/common/queryBuilder';

import type { CreateAlertState } from './context/types';
import { buildAlertCompositeQuery } from './Footer/utils';

function toQueryEnvelopes(query: Query): ICompositeMetricQuery['queries'] {
	return buildAlertCompositeQuery(query).queries;
}

/** Compares the queries as the backend receives them. */
export function hasAlertQueryChanged(saved: Query, shown: Query): boolean {
	return !isEqual(toQueryEnvelopes(saved), toQueryEnvelopes(shown));
}

// The value input stores text; compare the number the rule saves.
function withNumericThresholds(
	state: CreateAlertState | undefined,
): CreateAlertState | undefined {
	return (
		state && {
			...state,
			threshold: {
				...state.threshold,
				thresholds: state.threshold.thresholds.map((threshold) => ({
					...threshold,
					thresholdValue: parseFloat(String(threshold.thresholdValue)),
				})),
			},
		}
	);
}

export function hasAlertStateChanged(
	saved: CreateAlertState | undefined,
	shown: CreateAlertState,
): boolean {
	return !isEqual(withNumericThresholds(saved), withNumericThresholds(shown));
}

function toSignal(authoredQuery: Query): TelemetrytypesSignalDTO | undefined {
	const query = foldAISlot(authoredQuery);
	if (query.queryType !== EQueryType.QUERY_BUILDER) {
		return undefined;
	}
	return toSharedSignal(
		query.builder.queryData.map(
			({ dataSource }) => DATA_SOURCE_TO_SIGNAL[dataSource],
		),
	);
}

/** The alert's chart, with its query as the rule saves it. */
export function toAlertQueryView(
	query: Query,
	unit: string | undefined,
): DataViewDTO {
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
