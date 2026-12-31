import type { ReactNode } from 'react';
import { EventSourcePolyfill } from 'event-source-polyfill';
import { AllTheProviders, act, renderHook } from 'tests/test-utils';

import { EventSourceProvider, useEventSource } from '../EventSource';

jest.mock('event-source-polyfill', () => ({
	EventSourcePolyfill: jest.fn().mockImplementation(() => ({
		addEventListener: jest.fn(),
		removeEventListener: jest.fn(),
		close: jest.fn(),
	})),
}));

const CHECKOUT = "service.name = 'checkout'";

function wrapper({ children }: { children: ReactNode }): JSX.Element {
	return (
		<AllTheProviders>
			<EventSourceProvider>{children}</EventSourceProvider>
		</AllTheProviders>
	);
}

function connectLastStream(): void {
	const stream = jest.mocked(EventSourcePolyfill).mock.results.at(-1)?.value;
	const [, onOpen] =
		jest
			.mocked<EventSourcePolyfill>(stream)
			.addEventListener.mock.calls.find(([type]) => type === 'open') ?? [];
	(onOpen as () => void)();
}

describe('EventSourceProvider', () => {
	it('keeps the filter each stream opened with', () => {
		const { result } = renderHook(() => useEventSource(), { wrapper });

		act(() => result.current.handleStartOpenConnection(CHECKOUT));
		expect(result.current.streamFilter).toBe(CHECKOUT);

		act(() => result.current.handleStartOpenConnection());
		expect(result.current.streamFilter).toBe('');
	});

	it('keeps the filter on pause and forgets it on reset', () => {
		const { result } = renderHook(() => useEventSource(), { wrapper });
		act(() => result.current.handleStartOpenConnection(CHECKOUT));

		act(() => result.current.handleCloseConnection());
		expect(result.current.streamFilter).toBe(CHECKOUT);

		act(() => result.current.handleResetConnection());
		expect(result.current.streamFilter).toBe('');
	});

	it('plays while connecting and connected, and stops once closed', () => {
		const { result } = renderHook(() => useEventSource(), { wrapper });
		act(() => result.current.handleSetInitialLoading(false));
		expect(result.current.isPlaying).toBe(false);

		act(() => result.current.handleStartOpenConnection());
		expect(result.current.isPlaying).toBe(true);

		act(() => connectLastStream());
		expect(result.current.isConnectionOpen).toBe(true);
		expect(result.current.isPlaying).toBe(true);

		act(() => result.current.handleCloseConnection());
		expect(result.current.isPlaying).toBe(false);
	});
});
