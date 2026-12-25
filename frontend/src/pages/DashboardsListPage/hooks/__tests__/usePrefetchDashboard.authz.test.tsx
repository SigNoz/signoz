import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GetDashboardV2200 } from 'api/generated/services/sigNoz.schemas';
import { getGetDashboardV2QueryKey } from 'api/generated/services/dashboard';
import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { renderHook } from 'tests/test-utils';

import { usePrefetchDashboard } from '../usePrefetchDashboard';

const response = { status: 'success', data: { id: 'dash-1' } };
const onRequest = jest.fn();

async function prefetch(queryClient: QueryClient): Promise<void> {
	const { result } = renderHook(() => usePrefetchDashboard(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
	await result.current('dash-1');
}

describe('usePrefetchDashboard', () => {
	beforeEach(() => {
		onRequest.mockClear();
		server.use(
			rest.get('*/api/v2/dashboards/dash-1', (_req, res, ctx) => {
				onRequest();
				return res(ctx.json(response));
			}),
		);
	});

	it('loads the dashboard into the entry its page reads', async () => {
		server.use(setupAuthzAdmin());
		const queryClient = new QueryClient();

		await prefetch(queryClient);

		expect(
			queryClient.getQueryData(getGetDashboardV2QueryKey({ id: 'dash-1' })),
		).toStrictEqual(response);
	});

	it('requests nothing without read permission', async () => {
		server.use(setupAuthzDenyAll());

		await prefetch(new QueryClient());

		expect(onRequest).not.toHaveBeenCalled();
	});

	it('keeps an opened dashboard as it is, however old', async () => {
		server.use(setupAuthzAdmin());
		const queryClient = new QueryClient();
		const edited = {
			status: 'success',
			data: { id: 'dash-1' } as GetDashboardV2200['data'],
		};
		queryClient.setQueryData(
			getGetDashboardV2QueryKey({ id: 'dash-1' }),
			edited,
			{
				updatedAt: 1,
			},
		);

		await prefetch(queryClient);

		expect(onRequest).not.toHaveBeenCalled();
	});
});
