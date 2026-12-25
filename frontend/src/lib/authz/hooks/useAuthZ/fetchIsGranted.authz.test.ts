import { QueryClient } from '@tanstack/react-query';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';

import { fetchIsGranted } from './fetchIsGranted';
import { buildPermission } from './utils';

const read = buildPermission('read', 'role:1');
const update = buildPermission('update', 'role:1');

describe('fetchIsGranted', () => {
	it('is true when every permission is granted, and caches each check', async () => {
		server.use(setupAuthzAdmin());
		const queryClient = new QueryClient();

		await expect(fetchIsGranted(queryClient, [read, update])).resolves.toBe(true);

		expect(queryClient.getQueryData(['authz', read])).toStrictEqual({
			[read]: { isGranted: true },
		});
	});

	it('is false when one permission is denied', async () => {
		server.use(setupAuthzDeny(update));

		await expect(fetchIsGranted(new QueryClient(), [read, update])).resolves.toBe(
			false,
		);
	});
});
