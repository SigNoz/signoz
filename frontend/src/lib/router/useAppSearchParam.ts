import { useCallback } from 'react';

import type { AppLocation } from './types';
import { useAppLocationValue } from './useAppLocationValue';

/**
 * One query param, without rendering the component when another one changes.
 * It follows the router, so a shallow nuqs write does not reach it.
 */
export function useAppSearchParam(name: string): string | null {
	const select = useCallback(
		({ search }: AppLocation): string | null =>
			new URLSearchParams(search).get(name),
		[name],
	);
	return useAppLocationValue(select);
}
