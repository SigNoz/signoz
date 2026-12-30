import { initialQueriesMap } from 'constants/queryBuilder';
import { deserialize } from 'lib/compositeQuery/serializer';
import { readUrl } from 'lib/urlParams/url';

import { getTopOperationList } from './__mocks__/getTopOperation';
import { TopOperationList } from './TopOperationsTable';
import {
	convertedTracesToDownloadData,
	getErrorRate,
	navigateToTrace,
} from './utils';

describe('Error Rate', () => {
	it('should return correct error rate', () => {
		const list: TopOperationList = getTopOperationList({
			errorCount: 10,
			numCalls: 100,
		});

		expect(getErrorRate(list)).toBe(10);
	});

	it('should handle no errors gracefully', () => {
		const list = getTopOperationList({ errorCount: 0, numCalls: 100 });
		expect(getErrorRate(list)).toBe(0);
	});

	it('should handle zero calls', () => {
		const list = getTopOperationList({ errorCount: 0, numCalls: 0 });
		expect(getErrorRate(list)).toBe(0);
	});
});

describe('convertedTracesToDownloadData', () => {
	it('should convert trace data correctly', () => {
		const data = [
			{
				name: 'op1',
				p50: 50000000,
				p95: 95000000,
				p99: 99000000,
				numCalls: 100,
				errorCount: 10,
			},
		];

		expect(convertedTracesToDownloadData(data)).toStrictEqual([
			{
				Name: 'op1',
				'P50 (in ms)': '50.00',
				'P95 (in ms)': '95.00',
				'P99 (in ms)': '99.00',
				'Number of calls': '100',
				'Error Rate (%)': '10.00',
			},
		]);
	});
});

describe('navigateToTrace', () => {
	it('keeps the query when the operation name has a #', () => {
		const safeNavigate = jest.fn() as jest.MockedFunction<(path: string) => void>;

		navigateToTrace({
			servicename: 'shop',
			operation: 'UsersController#index',
			minTime: 1_000_000,
			maxTime: 2_000_000,
			selectedTraceTags: '',
			apmToTraceQuery: initialQueriesMap.traces,
			safeNavigate,
			openInNewTab: false,
		});

		const url = readUrl(
			new URL(safeNavigate.mock.calls[0][0], 'http://localhost'),
		);
		expect(deserialize(url)).toStrictEqual(initialQueriesMap.traces);
	});
});
