import type { ReactNode } from 'react';
import { AllTheProviders, act, renderHook } from 'tests/test-utils';

import { EventSourceProvider, useEventSource } from '../EventSource';

jest.mock('event-source-polyfill', () => ({
	EventSourcePolyfill: jest.fn().mockImplementation(() => ({
		addEventListener: jest.fn(),
		removeEventListener: jest.fn(),
		close: jest.fn(),
	})),
}));

function wrapper({ children }: { children: ReactNode }): JSX.Element {
	return (
		<AllTheProviders>
			<EventSourceProvider>{children}</EventSourceProvider>
		</AllTheProviders>
	);
}

describe('EventSourceProvider', () => {
	it('keeps the filter each stream opened with', () => {
		const { result } = renderHook(() => useEventSource(), { wrapper });

		act(() => result.current.handleStartOpenConnection("service.name = 'a'"));
		expect(result.current.streamFilter).toBe("service.name = 'a'");

		act(() => result.current.handleStartOpenConnection());
		expect(result.current.streamFilter).toBe('');
	});
});
