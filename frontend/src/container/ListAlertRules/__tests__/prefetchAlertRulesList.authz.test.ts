import { QueryClient } from '@tanstack/react-query';
import { rememberFittedPageSize } from 'components/TanStackTableView/fittedPageSize';
import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';

import { TABLE_STORAGE_KEY } from '../constants';
import { prefetchAlertRulesList } from '../prefetchAlertRulesList';

const onRequest = jest.fn();

describe('prefetchAlertRulesList', () => {
	beforeEach(() => {
		onRequest.mockClear();
		server.use(
			rest.get('*/api/v3/rules', (req, res, ctx) => {
				onRequest(req.url.searchParams.get('limit'));
				return res(ctx.json({ status: 'success', data: { rules: [], total: 0 } }));
			}),
		);
	});

	afterEach(() => {
		localStorage.clear();
	});

	it('requests a first page of the size that last fitted the table', async () => {
		server.use(setupAuthzAdmin());
		rememberFittedPageSize(TABLE_STORAGE_KEY, 23);

		await prefetchAlertRulesList(new QueryClient());

		expect(onRequest.mock.calls).toStrictEqual([['23']]);
	});

	it('requests nothing without list permission', async () => {
		server.use(setupAuthzDenyAll());

		await prefetchAlertRulesList(new QueryClient());

		expect(onRequest).not.toHaveBeenCalled();
	});
});
