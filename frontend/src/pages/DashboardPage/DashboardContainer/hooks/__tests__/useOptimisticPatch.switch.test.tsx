import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
	getGetDashboardV2QueryKey,
	// eslint-disable-next-line no-restricted-imports -- the hook's own test controls the underlying patchDashboardV2 call.
	patchDashboardV2,
} from 'api/generated/services/dashboard';
import {
	DashboardtypesPatchOpDTO,
	type GetDashboardV2200,
} from 'api/generated/services/sigNoz.schemas';

import { useOptimisticPatch } from '../useOptimisticPatch';

jest.mock('api/generated/services/dashboard', () => ({
	...jest.requireActual('api/generated/services/dashboard'),
	patchDashboardV2: jest.fn(),
}));

const envelope = (name: string): GetDashboardV2200 =>
	({
		status: 'success',
		data: { spec: { display: { name } } },
	}) as GetDashboardV2200;
const keyOf = (id: string): ReturnType<typeof getGetDashboardV2QueryKey> =>
	getGetDashboardV2QueryKey({ id });
const renameOp = {
	op: DashboardtypesPatchOpDTO.replace,
	path: '/spec/display/name',
	value: 'first, renamed',
};

describe('useOptimisticPatch - another dashboard opens while a patch runs', () => {
	const setup = (): {
		client: QueryClient;
		patch: Promise<unknown>;
		settle: { resolve: (value: unknown) => void; reject: (e: Error) => void };
	} => {
		const settle = {} as ReturnType<typeof setup>['settle'];
		(patchDashboardV2 as jest.Mock).mockReturnValue(
			new Promise((resolve, reject) => Object.assign(settle, { resolve, reject })),
		);
		const client = new QueryClient();
		client.setQueryData(keyOf('first'), envelope('first'));
		client.setQueryData(keyOf('second'), envelope('second'));
		const { result, rerender } = renderHook(({ id }) => useOptimisticPatch(id), {
			initialProps: { id: 'first' },
			wrapper: ({ children }: { children?: ReactNode }): JSX.Element => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		});
		let patch: Promise<unknown> = Promise.resolve();
		act(() => {
			patch = result.current.patchAsync([renameOp]);
		});
		rerender({ id: 'second' });
		return { client, patch, settle };
	};

	it('writes the response to the dashboard that was patched', async () => {
		const { client, patch, settle } = setup();
		await waitFor(() =>
			expect(patchDashboardV2).toHaveBeenCalledWith({ id: 'first' }, [renameOp]),
		);

		await act(async () => {
			settle.resolve(envelope('first, from the server'));
			await patch;
		});

		expect(client.getQueryData(keyOf('first'))).toStrictEqual(
			envelope('first, from the server'),
		);
		expect(client.getQueryData(keyOf('second'))).toStrictEqual(
			envelope('second'),
		);
	});

	it('rolls back the dashboard that was patched', async () => {
		const { client, patch, settle } = setup();

		await act(async () => {
			settle.reject(new Error('boom'));
			await patch.catch(() => undefined);
		});

		expect(client.getQueryData(keyOf('first'))).toStrictEqual(envelope('first'));
		expect(client.getQueryData(keyOf('second'))).toStrictEqual(
			envelope('second'),
		);
	});
});
