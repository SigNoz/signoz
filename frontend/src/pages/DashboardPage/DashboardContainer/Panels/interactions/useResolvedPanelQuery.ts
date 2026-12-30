import { useMemo } from 'react';
import { useQuery } from 'react-query';
// eslint-disable-next-line no-restricted-imports -- global time still lives in redux
import { useSelector } from 'react-redux';
import { replaceVariables } from 'api/generated/services/querier';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { foldAISlot } from 'lib/query/builderSlot';
import { buildQueryRangeRequest } from 'pages/DashboardPage/DashboardContainer/queryV5/buildQueryRangeRequest';
import { envelopesToQuery } from 'pages/DashboardPage/DashboardContainer/queryV5/persesQueryAdapters';
import { selectResolvedVariables } from 'pages/DashboardPage/DashboardContainer/store/slices/variableSelectionSlice';
import { useDashboardStore } from 'pages/DashboardPage/DashboardContainer/store/useDashboardStore';
import type { AppState } from 'store/reducers';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import type { GlobalReducer } from 'types/reducer/globalTime';

import { requireQueryPanelDefinition } from '../capabilities';
import { toPanelType } from '../types/panelKind';
import type { UseResolvedPanelQueryReturn } from './types';

/**
 * The panel's query with its `$var` references substituted, for the explorer
 * URLs. Fetched only while the actions show and only when the dashboard has
 * selections; otherwise `query` already carries the references verbatim.
 */
export function useResolvedPanelQuery(
	panel: DashboardtypesPanelDTO,
	panelId: string,
	query: Query,
): UseResolvedPanelQueryReturn {
	const dashboardId = useDashboardStore((s) => s.dashboardId);
	const variables = useDashboardStore(selectResolvedVariables(dashboardId));
	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);
	const hasVariables = Object.keys(variables).length > 0;
	const kind = panel.spec.plugin.kind;
	const { queries } = panel.spec;
	// Redux global time is nanoseconds; the request takes integer epoch ms.
	const startMs = Math.floor(minTime / 1e6);
	const endMs = Math.floor(maxTime / 1e6);

	const { data, isFetching } = useQuery({
		queryKey: [
			REACT_QUERY_KEY.DASHBOARD_PANEL_RESOLVED_QUERY,
			panelId,
			kind,
			queries,
			variables,
			startMs,
			endMs,
		],
		queryFn: () =>
			replaceVariables(
				buildQueryRangeRequest({
					queries,
					queryCapabilities: requireQueryPanelDefinition(kind).queryCapabilities,
					startMs,
					endMs,
					variables,
				}),
			),
		enabled: hasVariables,
		staleTime: Infinity,
	});

	const resolvedQuery = useMemo(
		() =>
			hasVariables && data
				? foldAISlot(
						envelopesToQuery(
							data.data.compositeQuery?.queries ?? [],
							toPanelType(kind),
						),
					)
				: query,
		[hasVariables, data, query, kind],
	);

	return { resolvedQuery, isResolving: hasVariables && isFetching };
}
