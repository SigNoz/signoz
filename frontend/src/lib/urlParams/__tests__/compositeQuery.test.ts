import { QueryParams } from 'constants/query';
import { initialQueriesMap } from 'constants/queryBuilder';
import { compositeQueryAdapter } from 'lib/urlParams/adapters/compositeQuery';

const NAME = QueryParams.compositeQuery;

describe('compositeQueryAdapter', () => {
	it('matches only the composite query', () => {
		expect(compositeQueryAdapter.matches(NAME)).toBe(true);
		expect(compositeQueryAdapter.matches(QueryParams.tab)).toBe(false);
	});

	it('replaces the query and keeps other params', () => {
		const params = new URLSearchParams('tab=a');

		compositeQueryAdapter.write(NAME, initialQueriesMap.logs, params);
		compositeQueryAdapter.write(NAME, initialQueriesMap.traces, params);

		expect(compositeQueryAdapter.read(NAME, params)).toStrictEqual(
			initialQueriesMap.traces,
		);
		expect(params.getAll(NAME)).toHaveLength(1);
		expect(params.get('tab')).toBe('a');
	});

	it('has a broken query but reads it as null', () => {
		const params = new URLSearchParams('compositeQuery=%7Bbroken');

		expect(compositeQueryAdapter.has(NAME, params)).toBe(true);
		expect(compositeQueryAdapter.read(NAME, params)).toBeNull();
	});

	it('removes the query and keeps other params', () => {
		const params = new URLSearchParams('tab=a');
		compositeQueryAdapter.write(NAME, initialQueriesMap.logs, params);

		compositeQueryAdapter.remove(NAME, params);

		expect(params.toString()).toBe('tab=a');
	});
});
