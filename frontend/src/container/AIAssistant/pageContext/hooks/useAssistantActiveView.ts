import { useEffect } from 'react';

import {
	clearAssistantActiveView,
	setAssistantActiveViewPath,
} from '../store/useAssistantPageStore';

/** Publishes the tab the user is on as the page's `activeViewPath`; `key` is the backend's snake_case name. */
export function useAssistantActiveView(key: string | null): void {
	useEffect(() => {
		if (!key) {
			return undefined;
		}
		setAssistantActiveViewPath([key]);
		return (): void => clearAssistantActiveView(key);
	}, [key]);
}
