import { useCallback } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useDispatch } from 'react-redux';
import { QueryParams } from 'constants/query';
import useUrlQuery from 'hooks/useUrlQuery';
import GetMinMax from 'lib/getMinMax';
import { navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { UpdateTimeInterval } from 'store/actions';

import type { UseDurationHeatmapDragSelectReturn } from './types';

/** A drag across the grid zooms the explorer to the dragged time range. */
export function useDurationHeatmapDragSelect(): UseDurationHeatmapDragSelectReturn {
	const dispatch = useDispatch();
	const urlQuery = useUrlQuery();
	const location = useAppLocation();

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
			urlQuery.set(QueryParams.startTime, minTime.toString());
			urlQuery.set(QueryParams.endTime, maxTime.toString());
			urlQuery.delete(QueryParams.relativeTime);
			navigate(`${location.pathname}?${urlQuery.toString()}`);
		},
		[dispatch, location.pathname, urlQuery],
	);

	return { onDragSelect };
}
