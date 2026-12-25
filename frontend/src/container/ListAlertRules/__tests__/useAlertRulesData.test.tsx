import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getListRulesV3QueryKey } from 'api/generated/services/rules';
import type {
	ListRulesV3200,
	ListRulesV3Params,
} from 'api/generated/services/sigNoz.schemas';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { renderHook, waitFor } from 'tests/test-utils';

import { useAlertRulesData } from '../useAlertRulesData';

const VISITED: ListRulesV3Params = { limit: 10, offset: 0 };
const cached: ListRulesV3200 = {
	status: 'success',
	data: {
		rules: [{ id: 'rule-1' } as ListRulesV3200['data']['rules'][number]],
		total: 1,
		labels: [],
		reservedKeywords: [],
	},
};

describe('useAlertRulesData', () => {
	beforeEach(() => {
		server.use(
			rest.get('*/api/v3/rules', (_req, res, ctx) =>
				res(ctx.delay('infinite'), ctx.json(cached)),
			),
		);
	});

	it('keeps the rows of the last visit while they refresh, and hides those of another filter', async () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(getListRulesV3QueryKey(VISITED), cached, {
			updatedAt: 1,
		});

		const { result, rerender } = renderHook(
			({ params }: { params: ListRulesV3Params; children?: ReactNode }) =>
				useAlertRulesData(params),
			{
				initialProps: { params: VISITED },
				wrapper: ({ children }) => (
					<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
				),
			},
		);
		await waitFor(() => expect(queryClient.isFetching()).toBe(1));

		expect(result.current.rules).toHaveLength(1);
		expect(result.current.isLoadingRows).toBe(false);

		rerender({ params: { ...VISITED, query: 'severity = critical' } });

		expect(result.current.isLoadingRows).toBe(true);
	});

	it('keeps the rows when the first page only changes size, and hides them on the next page', async () => {
		const queryClient = new QueryClient();
		queryClient.setQueryData(getListRulesV3QueryKey(VISITED), cached);
		const { result, rerender } = renderHook(
			({ params }: { params: ListRulesV3Params; children?: ReactNode }) =>
				useAlertRulesData(params),
			{
				initialProps: { params: VISITED },
				wrapper: ({ children }) => (
					<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
				),
			},
		);

		rerender({ params: { limit: 23, offset: 0 } });
		expect(result.current.isLoadingRows).toBe(false);

		rerender({ params: { limit: 23, offset: 23 } });
		expect(result.current.isLoadingRows).toBe(true);
	});
});
