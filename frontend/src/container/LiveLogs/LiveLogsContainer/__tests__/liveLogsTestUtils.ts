import type { useEventSource } from 'providers/EventSource';

type EventSourceState = ReturnType<typeof useEventSource>;

export function mockEventSource(
	state: Pick<EventSourceState, 'isPlaying' | 'streamFilter'>,
): EventSourceState {
	return {
		eventSourceInstance: null,
		isConnectionOpen: false,
		isConnectionLoading: false,
		isConnectionError: false,
		initialLoading: false,
		reconnectDueToError: false,
		handleStartOpenConnection: jest.fn(),
		handleCloseConnection: jest.fn(),
		handleResetConnection: jest.fn(),
		handleSetInitialLoading: jest.fn(),
		...state,
	};
}
