import { useCallback } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useDispatch } from 'react-redux';
import { QueryParams } from 'constants/query';
import GetMinMax from 'lib/getMinMax';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { UpdateTimeInterval } from 'store/actions';

import type { UseDurationHeatmapDragSelectReturn } from './types';

/** A drag across the grid zooms the explorer to the dragged time range. */
export function useDurationHeatmapDragSelect(): UseDurationHeatmapDragSelectReturn {
	const dispatch = useDispatch();

	const onDragSelect = useCallback(
		(start: number, end: number): void => {
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);
			if (startTimestamp === endTimestamp) {
				return;
			}

			dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));

			const { minTime, maxTime } = GetMinMax('custom', [
				startTimestamp,
				endTimestamp,
			]);
			const { pathname, search } = getCurrentLocation();
			const urlQuery = new URLSearchParams(search);
			urlQuery.set(QueryParams.startTime, minTime.toString());
			urlQuery.set(QueryParams.endTime, maxTime.toString());
			urlQuery.delete(QueryParams.relativeTime);
			navigate(`${pathname}?${urlQuery.toString()}`);
		},
		[dispatch],
	);

	return { onDragSelect };
}
