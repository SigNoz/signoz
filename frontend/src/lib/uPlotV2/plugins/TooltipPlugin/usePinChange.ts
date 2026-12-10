import { useEffect } from 'react';

import type { ChartClickData } from './types';

/** Reports the pinned point, then null once it's unpinned or the chart unmounts. */
export function usePinChange(
	pinnedClickData: ChartClickData | null,
	onPinChange?: (clickData: ChartClickData | null) => void,
): void {
	useEffect(() => {
		if (!pinnedClickData || !onPinChange) {
			return undefined;
		}
		onPinChange(pinnedClickData);
		return (): void => onPinChange(null);
	}, [pinnedClickData, onPinChange]);
}
