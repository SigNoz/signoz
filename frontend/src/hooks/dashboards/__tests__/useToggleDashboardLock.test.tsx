import { ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
	getGetDashboardV2QueryKey,
	lockDashboardV2,
	unlockDashboardV2,
} from 'api/generated/services/dashboard';
import type { GetDashboardV2200 } from 'api/generated/services/sigNoz.schemas';

import { useToggleDashboardLock } from '../useToggleDashboardLock';

jest.mock('api/generated/services/dashboard', () => ({
	...jest.requireActual('api/generated/services/dashboard'),
	lockDashboardV2: jest.fn(),
	unlockDashboardV2: jest.fn(),
}));

const DASHBOARD_ID = 'dash-1';
const unlocked = {
	status: 'success',
	data: { locked: false },
} as GetDashboardV2200;
const key = getGetDashboardV2QueryKey({ id: DASHBOARD_ID });

/** Flips its own state before the request answers, as the dashboard toolbar does. */
function useOptimisticToggle({
	dashboardId = DASHBOARD_ID,
	...callbacks
}: {
	dashboardId?: string;
	onSuccess: (locked: boolean) => void;
	onError: (error: unknown, locked: boolean) => void;
}): { isLocked: boolean; toggle: () => void } {
	const [isLocked, setIsLocked] = useState(false);
	const { toggleLock } = useToggleDashboardLock({
		dashboardId,
		isLocked,
		...callbacks,
	});
	return {
		isLocked,
		toggle: (): void => {
			setIsLocked(!isLocked);
			toggleLock();
		},
	};
}

function setup(): {
	client: QueryClient;
	onSuccess: jest.Mock;
	onError: jest.Mock;
	result: { current: ReturnType<typeof useOptimisticToggle> };
	open: (dashboardId: string) => void;
} {
	const client = new QueryClient();
	client.setQueryData(key, unlocked);
	const onSuccess = jest.fn();
	const onError = jest.fn();
	const { result, rerender } = renderHook(
		({ dashboardId }) => useOptimisticToggle({ dashboardId, onSuccess, onError }),
		{
			initialProps: { dashboardId: DASHBOARD_ID },
			wrapper: ({ children }: { children?: ReactNode }): JSX.Element => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		},
	);
	return {
		client,
		onSuccess,
		onError,
		result,
		open: (dashboardId): void => rerender({ dashboardId }),
	};
}

describe('useToggleDashboardLock', () => {
	beforeEach(() => jest.clearAllMocks());

	it('caches and reports the requested state when the caller flips its own first', async () => {
		(lockDashboardV2 as jest.Mock).mockResolvedValue(undefined);
		const { client, onSuccess, result } = setup();

		act(() => result.current.toggle());

		await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(true));
		expect(client.getQueryData(key)).toMatchObject({ data: { locked: true } });
		expect(unlockDashboardV2).not.toHaveBeenCalled();
	});

	it('caches the lock on the dashboard it was asked for when another one opens', async () => {
		(lockDashboardV2 as jest.Mock).mockResolvedValue(undefined);
		const { client, onSuccess, result, open } = setup();
		const otherKey = getGetDashboardV2QueryKey({ id: 'dash-2' });
		client.setQueryData(otherKey, unlocked);

		act(() => result.current.toggle());
		open('dash-2');

		await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(true));
		expect(client.getQueryData(key)).toMatchObject({ data: { locked: true } });
		expect(client.getQueryData(otherKey)).toMatchObject({
			data: { locked: false },
		});
	});

	it('reports the state it failed to reach', async () => {
		const error = new Error('nope');
		(lockDashboardV2 as jest.Mock).mockRejectedValue(error);
		const { client, onError, result } = setup();

		act(() => result.current.toggle());

		await waitFor(() => expect(onError).toHaveBeenCalledWith(error, true));
		expect(client.getQueryData(key)).toMatchObject({ data: { locked: false } });
	});
});
