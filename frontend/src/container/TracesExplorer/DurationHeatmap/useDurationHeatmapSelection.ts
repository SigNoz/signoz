import { useCallback } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useDispatch } from 'react-redux';
import { QueryParams } from 'constants/query';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import GetMinMax from 'lib/getMinMax';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { MS_PER_SECOND } from 'lib/visualization/charts/Heatmap/constants';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import { UpdateTimeInterval } from 'store/actions';

import type {
	UseDurationHeatmapSelectionArgs,
	UseDurationHeatmapSelectionReturn,
} from './types';
import { applyDurationRange } from './utils';

/**
 * A drag narrows the list to the selected time and duration in one history entry, so
 * Back undoes it. The filter goes through the URL like a quick filter, which keeps it
 * out of recent searches.
 */
export function useDurationHeatmapSelection({
	minTimeScale,
	maxTimeScale,
}: UseDurationHeatmapSelectionArgs): UseDurationHeatmapSelectionReturn {
	const dispatch = useDispatch();
	const { stagedQuery, redirectWithQueryBuilderData } = useQueryBuilder();

	const onBoxSelect = useCallback(
		(selection: HeatmapBoxSelection): void => {
			if (!stagedQuery) {
				return;
			}
			// The columns at either end can reach past the window.
			const range: [number, number] = [
				Math.max(selection.startTime, (minTimeScale ?? 0) * MS_PER_SECOND),
				Math.min(selection.endTime, (maxTimeScale ?? Infinity) * MS_PER_SECOND),
			];
			const { minTime, maxTime } = GetMinMax('custom', range);
			dispatch(UpdateTimeInterval('custom', range));

			if (selection.lowerBound === null && selection.upperBound === null) {
				// Sending the query too would drop filter text that has not been run.
				const { pathname, search } = getCurrentLocation();
				const urlQuery = new URLSearchParams(search);
				urlQuery.set(QueryParams.startTime, String(minTime));
				urlQuery.set(QueryParams.endTime, String(maxTime));
				urlQuery.delete(QueryParams.relativeTime);
				navigate(`${pathname}?${urlQuery.toString()}`);
				return;
			}

			redirectWithQueryBuilderData(
				applyDurationRange(stagedQuery, selection),
				{
					[QueryParams.startTime]: String(minTime),
					[QueryParams.endTime]: String(maxTime),
					[QueryParams.relativeTime]: null,
				},
				undefined,
				true,
				{ replace: false },
			);
		},
		[
			dispatch,
			maxTimeScale,
			minTimeScale,
			redirectWithQueryBuilderData,
			stagedQuery,
		],
	);

	return { onBoxSelect };
}
