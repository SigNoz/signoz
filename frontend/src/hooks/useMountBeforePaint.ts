import { useLayoutEffect, useState } from 'react';

/**
 * False on the first render, then true before the browser paints. Content that
 * waits for it mounts after the effects of what mounted beside it, and the user
 * never sees the step in between. `isSkipped` is read once.
 */
export function useMountBeforePaint(isSkipped = false): boolean {
	const [isReady, setIsReady] = useState(isSkipped);

	useLayoutEffect(() => {
		setIsReady(true);
	}, []);

	return isReady;
}
