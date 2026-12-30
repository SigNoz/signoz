import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { serialize } from 'lib/compositeQuery/serializer';
import { getCurrentLocation } from 'lib/router/navigation';
import { readCompleteQuery } from 'tests/composite-query';
import { unmockSafeNavigate } from 'tests/router-mocks';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';
import { buildUrl, readUrl } from 'lib/urlParams/url';

describe('QueryBuilderProvider on a complete url query without an id', () => {
	it('stages the query and writes its id to the url', async () => {
		unmockSafeNavigate();
		const { id: _, ...query } = initialQueriesMap.logs;
		// An object `having` leaves the missing id as the only thing to repair.
		query.builder = {
			...query.builder,
			queryData: [{ ...query.builder.queryData[0], having: { expression: '' } }],
		};
		const { result } = renderHook(() => useQueryBuilder(), {
			wrapper: ({ children }): JSX.Element => (
				<AllTheProviders
					initialRoute={buildUrl(ROUTES.LOGS_EXPLORER, serialize(query))}
				>
					{children}
				</AllTheProviders>
			),
		});

		await waitFor(() =>
			expect(result.current.stagedQuery?.builder).toMatchObject(query.builder),
		);
		const written = readCompleteQuery(readUrl(getCurrentLocation()));
		expect(written.id).toBe(result.current.stagedQuery?.id);
	});
});
