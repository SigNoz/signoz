import { useCallback, useEffect, useState } from 'react';
import { updateTimeInterval } from 'store/globalTime/globalTimeStore';
import { useAppLocation } from 'lib/router/useAppLocation';
import { QueryParams } from 'constants/query';
import {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import useUrlQuery from 'hooks/useUrlQuery';
import GetMinMax from 'lib/getMinMax';
import getTimeString from 'lib/getTimeString';
import { navigate } from 'lib/router/navigation';
import { getTimeRange } from 'utils/getTimeRange';

interface UseTimeSeriesTimeManagementProps {
	globalSelectedTime: Time | CustomTimeType;
	maxTime: number;
	minTime: number;
}

interface UseTimeSeriesTimeManagementResult {
	minTimeScale: number | undefined;
	maxTimeScale: number | undefined;
	onDragSelect: (start: number, end: number) => void;
}

export function useTimeSeriesTimeManagement({
	globalSelectedTime,
	maxTime,
	minTime,
}: UseTimeSeriesTimeManagementProps): UseTimeSeriesTimeManagementResult {
	const urlQuery = useUrlQuery();
	const location = useAppLocation();

	const [minTimeScale, setMinTimeScale] = useState<number>();
	const [maxTimeScale, setMaxTimeScale] = useState<number>();

	useEffect((): void => {
		const { startTime, endTime } = getTimeRange();
		setMinTimeScale(startTime);
		setMaxTimeScale(endTime);
	}, [maxTime, minTime, globalSelectedTime]);

	const onDragSelect = useCallback(
		(start: number, end: number): void => {
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			if (startTimestamp !== endTimestamp) {
				updateTimeInterval('custom', [startTimestamp, endTimestamp]);
			}

			const { maxTime, minTime } = GetMinMax('custom', [
				startTimestamp,
				endTimestamp,
			]);

			urlQuery.set(QueryParams.startTime, minTime.toString());
			urlQuery.set(QueryParams.endTime, maxTime.toString());
			urlQuery.delete(QueryParams.relativeTime);
			const generatedUrl = `${location.pathname}?${urlQuery.toString()}`;
			navigate(generatedUrl);
		},
		[location.pathname, urlQuery],
	);

	const handleBackNavigation = useCallback((): void => {
		const searchParams = new URLSearchParams(window.location.search);
		const startTime = searchParams.get(QueryParams.startTime);
		const endTime = searchParams.get(QueryParams.endTime);
		const relativeTime = searchParams.get(
			QueryParams.relativeTime,
		) as CustomTimeType;

		if (relativeTime) {
			updateTimeInterval(relativeTime);
		} else if (startTime && endTime && startTime !== endTime) {
			updateTimeInterval('custom', [
				parseInt(getTimeString(startTime), 10),
				parseInt(getTimeString(endTime), 10),
			]);
		}
	}, []);

	useEffect(() => {
		window.addEventListener('popstate', handleBackNavigation);
		return (): void => {
			window.removeEventListener('popstate', handleBackNavigation);
		};
	}, [handleBackNavigation]);

	return {
		minTimeScale,
		maxTimeScale,
		onDragSelect,
	};
}
