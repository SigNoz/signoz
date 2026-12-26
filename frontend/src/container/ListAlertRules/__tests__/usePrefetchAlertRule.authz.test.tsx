import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getGetRuleByIDQueryKey } from 'api/generated/services/rules';
import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { renderHook } from 'tests/test-utils';

import { usePrefetchAlertRule } from '../usePrefetchAlertRule';

const response = { status: 'success', data: { id: 'rule-1' } };
const onRequest = jest.fn();

async function prefetch(queryClient: QueryClient): Promise<void> {
	const { result } = renderHook(() => usePrefetchAlertRule(), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		),
	});
	await result.current('rule-1');
}

describe('usePrefetchAlertRule', () => {
	beforeEach(() => {
		onRequest.mockClear();
		server.use(
			rest.get('*/api/v2/rules/rule-1', (_req, res, ctx) => {
				onRequest();
				return res(ctx.json(response));
			}),
		);
	});

	it('loads the rule into the entry its page reads', async () => {
		server.use(setupAuthzAdmin());
		const queryClient = new QueryClient();

		await prefetch(queryClient);

		expect(
			queryClient.getQueryData(getGetRuleByIDQueryKey({ id: 'rule-1' })),
		).toStrictEqual(response);
	});

	it('requests nothing without read permission', async () => {
		server.use(setupAuthzDenyAll());

		await prefetch(new QueryClient());

		expect(onRequest).not.toHaveBeenCalled();
	});
});
