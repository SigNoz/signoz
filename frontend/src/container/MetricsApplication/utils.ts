import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { withBasePath } from 'utils/basePath';
import { buildUrl, emptyUrl } from 'lib/urlParams/url';

import { TopOperationList } from './TopOperationsTable';
import { NavigateToTraceProps } from './types';

export const getErrorRate = (list: TopOperationList): number => {
	if (list.errorCount === 0 && list.numCalls === 0) {
		return 0;
	}
	return (list.errorCount / list.numCalls) * 100;
};

export const navigateToTrace = ({
	servicename,
	operation,
	minTime,
	maxTime,
	selectedTraceTags,
	apmToTraceQuery,
	safeNavigate,
	openInNewTab = false,
}: NavigateToTraceProps): void => {
	const url = emptyUrl();
	url.query.set(
		QueryParams.startTime,
		Math.floor(minTime / 1_000_000).toString(),
	);
	url.query.set(QueryParams.endTime, Math.floor(maxTime / 1_000_000).toString());
	applySerializedParams(serialize(apmToTraceQuery), url);
	url.query.set(
		'selected',
		`{"serviceName":["${servicename}"],"operation":["${operation}"]}`,
	);
	url.query.set(
		'filterToFetchData',
		'["duration","status","serviceName","operation"]',
	);
	url.query.set('spanAggregateCurrentPage', '1');
	url.query.set('selectedTags', selectedTraceTags);

	const newTraceExplorerPath = buildUrl(ROUTES.TRACES_EXPLORER, url);

	if (openInNewTab) {
		window.open(withBasePath(newTraceExplorerPath), '_blank');
	} else {
		safeNavigate(newTraceExplorerPath);
	}
};

export const convertedTracesToDownloadData = (
	originalData: TopOperationList[],
): Record<string, string>[] =>
	originalData.map((item) => {
		const newObj: Record<string, string> = {
			Name: item.name,
			'P50 (in ms)': (item.p50 / 1000000).toFixed(2),
			'P95 (in ms)': (item.p95 / 1000000).toFixed(2),
			'P99 (in ms)': (item.p99 / 1000000).toFixed(2),
			'Number of calls': item.numCalls.toString(),
			'Error Rate (%)': getErrorRate(item).toFixed(2),
		};

		return newObj;
	});
