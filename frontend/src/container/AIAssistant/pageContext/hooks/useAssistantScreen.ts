import { useEffect } from 'react';

import type { AssistantScreenState } from '../types';
import { setAssistantScreen } from '../store/useAssistantPageStore';

/** Publishes what the screen knows about itself, and clears it when the screen goes. */
export function useAssistantScreen({ liveMode }: AssistantScreenState): void {
	useEffect(() => {
		setAssistantScreen({ liveMode });
		return (): void => setAssistantScreen({ liveMode: undefined });
	}, [liveMode]);
}
