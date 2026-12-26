import { QueryClient } from '@tanstack/react-query';
import { getListDashboardsForUserV2QueryKey } from 'api/generated/services/dashboard';
import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';

import { DEFAULT_LIST_PARAMS } from '../constants/listParams';
import { prefetchDashboardsList } from '../prefetchDashboardsList';

const response = { status: 'success', data: { dashboards: [], total: 0 } };
const onRequest = jest.fn();

describe('prefetchDashboardsList', () => {
	beforeEach(() => {
		onRequest.mockClear();
		server.use(
			rest.get('*/dashboards', (_req, res, ctx) => {
				onRequest();
				return res(ctx.json(response));
			}),
		);
	});

	it('loads the first page into the entry the list opens on', async () => {
		server.use(setupAuthzAdmin());
		const queryClient = new QueryClient();

		await prefetchDashboardsList(queryClient);

		expect(
			queryClient.getQueryData(
				getListDashboardsForUserV2QueryKey(DEFAULT_LIST_PARAMS),
			),
		).toStrictEqual(response);
	});

	it('requests no dashboards without list permission', async () => {
		server.use(setupAuthzDenyAll());

		await prefetchDashboardsList(new QueryClient());

		expect(onRequest).not.toHaveBeenCalled();
	});
});
