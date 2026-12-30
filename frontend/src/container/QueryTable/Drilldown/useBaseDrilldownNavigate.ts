import { useCallback } from 'react';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { serialize } from 'lib/compositeQuery/serializer';
import { buildUrl } from 'lib/urlParams/url';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { getViewQuery } from './drilldownUtils';
import { AggregateData } from './useAggregateDrilldown';

type DrilldownKey = 'view_logs' | 'view_metrics' | 'view_traces';

const DRILLDOWN_ROUTE_MAP: Record<DrilldownKey, string> = {
	view_logs: ROUTES.LOGS_EXPLORER,
	view_metrics: ROUTES.METRICS_EXPLORER,
	view_traces: ROUTES.TRACES_EXPLORER,
};

const getRoute = (key: string): string =>
	DRILLDOWN_ROUTE_MAP[key as DrilldownKey] ?? '';

interface UseBaseDrilldownNavigateProps {
	resolvedQuery: Query;
	aggregateData: AggregateData | null;
	callback?: () => void;
}

const useBaseDrilldownNavigate = ({
	resolvedQuery,
	aggregateData,
	callback,
}: UseBaseDrilldownNavigateProps): ((key: string) => void) => {
	const { safeNavigate } = useSafeNavigate();

	return useCallback(
		(key: string): void => {
			const route = getRoute(key);
			const viewQuery = getViewQuery(
				resolvedQuery,
				aggregateData?.filters ?? [],
				key,
				aggregateData?.queryName ?? '',
			);

			if (!viewQuery || !route) {
				callback?.();
				return;
			}

			const url = serialize(viewQuery);
			const timeRange = aggregateData?.timeRange;
			if (timeRange) {
				url.query.set(QueryParams.startTime, timeRange.startTime.toString());
				url.query.set(QueryParams.endTime, timeRange.endTime.toString());
			}

			if (route === ROUTES.METRICS_EXPLORER) {
				url.query.set(
					QueryParams.summaryFilters,
					JSON.stringify(viewQuery.builder.queryData[0].filters),
				);
			}

			safeNavigate(buildUrl(route, url), {
				newTab: true,
			});

			callback?.();
		},
		[resolvedQuery, safeNavigate, callback, aggregateData],
	);
};

export function buildDrilldownUrl(
	resolvedQuery: Query,
	aggregateData: AggregateData | null,
	key: string,
): string | null {
	const route = getRoute(key);
	const viewQuery = getViewQuery(
		resolvedQuery,
		aggregateData?.filters ?? [],
		key,
		aggregateData?.queryName ?? '',
	);

	if (!viewQuery || !route) {
		return null;
	}

	const url = serialize(viewQuery);
	const timeRange = aggregateData?.timeRange;
	if (timeRange) {
		url.query.set(QueryParams.startTime, timeRange.startTime.toString());
		url.query.set(QueryParams.endTime, timeRange.endTime.toString());
	}

	if (route === ROUTES.METRICS_EXPLORER) {
		url.query.set(
			QueryParams.summaryFilters,
			JSON.stringify(viewQuery.builder.queryData[0].filters),
		);
	}

	return buildUrl(route, url);
}

export { getRoute };
export default useBaseDrilldownNavigate;
