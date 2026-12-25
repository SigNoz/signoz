import { UseQueryResult } from '@tanstack/react-query';
import getStartEndRangeTime from 'lib/getStartEndRangeTime';
import { getAppTime } from 'store/globalTime/globalTimeStore';
import { MetricQueryRangeSuccessResponse } from 'types/api/metrics/getQueryRange';
import { QueryRangeRequestV5 } from 'types/api/v5/queryRange';

export const getTimeRangeFromQueryRangeRequest = (
	widgetParams?: QueryRangeRequestV5,
): Record<string, number> => {
	if (widgetParams && widgetParams?.start && widgetParams?.end) {
		return {
			startTime: widgetParams.start / 1000,
			endTime: widgetParams.end / 1000,
		};
	}
	const { selectedTime } = getAppTime();

	const { start: globalStartTime, end: globalEndTime } = getStartEndRangeTime({
		type: 'GLOBAL_TIME',
		interval: selectedTime,
	});

	return {
		startTime: (parseInt(globalStartTime, 10) * 1e3) / 1000,
		endTime: (parseInt(globalEndTime, 10) * 1e3) / 1000,
	};
};

export const getTimeRange = (
	widgetQueryRange?: UseQueryResult<MetricQueryRangeSuccessResponse, Error>,
): Record<string, number> => {
	const widgetParams = widgetQueryRange?.data?.params;

	return getTimeRangeFromQueryRangeRequest(widgetParams);
};
