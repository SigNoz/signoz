import { useEffect, useRef } from 'react';
import logEvent from 'api/common/logEvent';

import { AIConnectorEvents } from '../events';

interface PageViewState {
	isFetching: boolean;
	role: string;
	connectionCount: number | undefined;
	connectorsDisabled: boolean;
}

// Waits for in-flight fetches so a revisit served from cache logs fresh values.
export function useConnectorsPageViewEvent({
	isFetching,
	role,
	connectionCount,
	connectorsDisabled,
}: PageViewState): void {
	const hasLogged = useRef(false);

	useEffect(() => {
		if (isFetching || hasLogged.current) {
			return;
		}
		hasLogged.current = true;
		void logEvent(AIConnectorEvents.PageViewed, {
			role,
			connectionCount,
			connectorsDisabled,
		});
	}, [isFetching, role, connectionCount, connectorsDisabled]);
}
