import { useMemo } from 'react';

import { useAssistantPageStore } from '../store/useAssistantPageStore';
import type { AssistantPageInput } from '../types';
import { useAssistantSurface } from './useAssistantSurface';

/** The screen the user is on: its surface and selected tabs. */
export function useAssistantPage(): AssistantPageInput {
	const surface = useAssistantSurface();
	const activeViewPath = useAssistantPageStore((state) => state.activeViewPath);
	return useMemo(() => ({ surface, activeViewPath }), [surface, activeViewPath]);
}
