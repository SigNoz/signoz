import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { prepareRoute } from 'AppRoutes/prepareRoute';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import type { NavigateOptions } from 'lib/router/types';

import { getActiveMenuKeyFromPath } from './sideNav.utils';

export interface UseMenuNavigationReturn {
	activeMenuKey: string;
	openMenuItem: (key: string, url: string, options?: NavigateOptions) => void;
}

/**
 * Highlights the clicked item and lets it paint before the page switches, since
 * mounting a page blocks the browser. The old page stays up until then, and a
 * little longer when the new one would open empty.
 */
export function useMenuNavigation(pathname: string): UseMenuNavigationReturn {
	const queryClient = useQueryClient();
	const [openingKey, setOpeningKey] = useState<string | null>(null);
	const lastClick = useRef(0);

	const openMenuItem = useCallback(
		(key: string, url: string, options?: NavigateOptions): void => {
			lastClick.current += 1;
			const click = lastClick.current;
			const { pathname: clickedFrom } = getCurrentLocation();
			setOpeningKey(getActiveMenuKeyFromPath(key));
			// The timer runs once the frame is on screen.
			requestAnimationFrame(() => {
				setTimeout(async () => {
					await prepareRoute(queryClient, key);
					if (click !== lastClick.current) {
						return;
					}
					// The user can leave another way while the page gets ready.
					if (getCurrentLocation().pathname === clickedFrom) {
						navigate(url, options);
					}
					setOpeningKey(null);
				});
			});
		},
		[queryClient],
	);

	return {
		activeMenuKey: openingKey ?? getActiveMenuKeyFromPath(pathname),
		openMenuItem,
	};
}
