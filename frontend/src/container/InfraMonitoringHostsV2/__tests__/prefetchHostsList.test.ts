import { QueryClient } from '@tanstack/react-query';
import { rememberFittedPageSize } from 'components/TanStackTableView/fittedPageSize';
import { getK8sTableStorageKey } from 'container/InfraMonitoringK8sV2/Base/k8sListRequest';
import { InfraMonitoringEntity } from 'container/InfraMonitoringK8sV2/constants';
import { server } from 'mocks-server/server';
import { rest } from 'msw';

import { prefetchHostsList } from '../prefetchHostsList';

const HOSTS_URL = '*/api/v2/infra_monitoring/hosts';

describe('prefetchHostsList', () => {
	afterEach(() => {
		localStorage.clear();
	});

	it('requests a first page of the size that last fitted the table', async () => {
		const onRequest = jest.fn();
		server.use(
			rest.post(HOSTS_URL, async (req, res, ctx) => {
				onRequest(await req.json());
				return res(
					ctx.json({ status: 'success', data: { records: [], total: 0 } }),
				);
			}),
		);
		rememberFittedPageSize(
			getK8sTableStorageKey(InfraMonitoringEntity.HOSTS),
			23,
		);
		const queryClient = new QueryClient();

		await prefetchHostsList(queryClient);

		expect(onRequest).toHaveBeenCalledTimes(1);
		expect(onRequest).toHaveBeenCalledWith(
			expect.objectContaining({ limit: 23, offset: 0 }),
		);
		expect(queryClient.getQueryCache().getAll()[0].state.status).toBe('success');
	});

	it('leaves no data behind when the request fails', async () => {
		server.use(rest.post(HOSTS_URL, (_req, res, ctx) => res(ctx.status(500))));
		const queryClient = new QueryClient();
		queryClient.setDefaultOptions({ queries: { retry: false } });

		await prefetchHostsList(queryClient);

		expect(queryClient.getQueryCache().getAll()[0].state).toMatchObject({
			status: 'error',
			data: undefined,
		});
	});
});
