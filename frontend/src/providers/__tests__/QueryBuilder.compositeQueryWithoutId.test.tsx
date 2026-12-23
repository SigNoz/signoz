import { initialQueriesMap } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import {
	applySerializedParams,
	serialize,
} from 'lib/compositeQuery/serializer';
import { getCurrentLocation } from 'lib/router/navigation';
import { readCompleteQuery } from 'tests/composite-query';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

// The mock `jest.config.ts` maps never navigates; the extension slips past it.
jest.mock('hooks/useSafeNavigate', () =>
	jest.requireActual('../../hooks/useSafeNavigate.ts'),
);

describe('QueryBuilderProvider on a complete url query without an id', () => {
	it('stages the query and writes its id to the url', async () => {
		const { id: _, ...query } = initialQueriesMap.logs;
		// An object `having` leaves the missing id as the only thing to repair.
		query.builder = {
			...query.builder,
			queryData: [{ ...query.builder.queryData[0], having: { expression: '' } }],
		};
		const params = new URLSearchParams();
		applySerializedParams(serialize(query), params);

		const { result } = renderHook(() => useQueryBuilder(), {
			wrapper: ({ children }): JSX.Element => (
				<AllTheProviders initialRoute={`${ROUTES.LOGS_EXPLORER}?${params}`}>
					{children}
				</AllTheProviders>
			),
		});

		await waitFor(() =>
			expect(result.current.stagedQuery?.builder).toMatchObject(query.builder),
		);
		const written = readCompleteQuery(
			new URLSearchParams(getCurrentLocation().search),
		);
		expect(written.id).toBe(result.current.stagedQuery?.id);
	});
});
