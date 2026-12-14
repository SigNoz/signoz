import { useEffect, useRef } from 'react';
import logEvent from 'api/common/logEvent';

import { AIConnectorEvents } from '../events';

interface PageViewState {
	isLoading: boolean;
	role: string;
	connectionCount: number | undefined;
	connectorsDisabled: boolean;
}

export function useConnectorsPageViewEvent({
	isLoading,
	role,
	connectionCount,
	connectorsDisabled,
}: PageViewState): void {
	const hasLogged = useRef(false);

	useEffect(() => {
		if (isLoading || hasLogged.current) {
			return;
		}
		hasLogged.current = true;
		void logEvent(AIConnectorEvents.PageViewed, {
			role,
			connectionCount,
			connectorsDisabled,
		});
	}, [isLoading, role, connectionCount, connectorsDisabled]);
}
