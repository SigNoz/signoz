import { renderHook } from 'tests/test-utils';
import { initialQueriesMap, OPERATORS } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { useAddToQuery } from '../useAddToQuery';

jest.mock('hooks/queryBuilder/useQueryBuilder');

type QueryBuilder = ReturnType<typeof useQueryBuilder>;

const redirectWithQueryBuilderData = jest.fn() as jest.MockedFunction<
	QueryBuilder['redirectWithQueryBuilderData']
>;

function mockQueryBuilder(builder: Partial<QueryBuilder>): void {
	jest.mocked(useQueryBuilder).mockReturnValue(builder as QueryBuilder);
}

const currentQuery: Query = {
	...initialQueriesMap.logs,
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: [
			{
				...initialQueriesMap.logs.builder.queryData[0],
				source: 'audit',
			},
		],
	},
};

beforeEach(() => {
	jest.clearAllMocks();
	mockQueryBuilder({ currentQuery, redirectWithQueryBuilderData });
});

describe('useAddToQuery', () => {
	it('appends a filter on the clicked field and redirects with the query', () => {
		const { result } = renderHook(() => useAddToQuery());

		result.current('signoz.principal.email', 'alice@acme.com', OPERATORS['=']);

		expect(redirectWithQueryBuilderData).toHaveBeenCalledTimes(1);
		const [nextQuery] = redirectWithQueryBuilderData.mock.calls[0] as [Query];
		const { filters } = nextQuery.builder.queryData[0];
		expect(filters?.items).toHaveLength(1);
		expect(filters?.items[0]).toStrictEqual(
			expect.objectContaining({
				key: expect.objectContaining({ key: 'signoz.principal.email' }),
				op: '=',
				value: 'alice@acme.com',
			}),
		);
	});

	it('keeps the filters already on the query', () => {
		const withFilter: Query = {
			...currentQuery,
			builder: {
				...currentQuery.builder,
				queryData: [
					{
						...currentQuery.builder.queryData[0],
						filters: {
							op: 'AND',
							items: [
								{
									id: 'existing',
									key: { key: 'event_name', type: '', dataType: 'string' },
									op: '=',
									value: 'signoz.audit.create',
								},
							],
						},
					},
				],
			},
		} as Query;
		mockQueryBuilder({
			currentQuery: withFilter,
			redirectWithQueryBuilderData,
		});
		const { result } = renderHook(() => useAddToQuery());

		result.current('signoz.resource.kind', 'dashboard', OPERATORS['=']);

		const [nextQuery] = redirectWithQueryBuilderData.mock.calls[0] as [Query];
		const items = nextQuery.builder.queryData[0].filters?.items ?? [];
		expect(items.map((item) => item.key?.key)).toStrictEqual([
			'event_name',
			'signoz.resource.kind',
		]);
	});

	it('keeps the audit source on the query', () => {
		const { result } = renderHook(() => useAddToQuery());

		result.current('signoz.audit.outcome', 'failure', OPERATORS['=']);

		const [nextQuery] = redirectWithQueryBuilderData.mock.calls[0] as [Query];
		expect(nextQuery.builder.queryData[0].source).toBe('audit');
	});
});
