import { useMemo } from 'react';
import type { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { useAppLocation } from 'lib/router/useAppLocation';

import { getSurface } from '../utils/routeSurfaces/getSurface';
import { useAssistantPageStore } from '../store/useAssistantPageStore';

/** The surface of the screen the user is on; `null` sends no page. */
export function useAssistantSurface(): KnownAssistantSurfaceDTO | null {
	const { pathname, search } = useAppLocation();
	const screen = useAssistantPageStore((state) => state.screen);
	return useMemo(
		() => getSurface({ pathname, search }, screen),
		[pathname, search, screen],
	);
}
