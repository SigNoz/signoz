import { startTransition, useEffect, useState } from 'react';

/**
 * False on the first render, then true in a transition: the placeholder paints
 * at once and the heavy render that follows can be interrupted by input.
 * `isSkipped`, read once, is for content whose parent mount is already deferred.
 */
export function useDeferredMount(isSkipped = false): boolean {
	const [isReady, setIsReady] = useState(isSkipped);

	useEffect(() => {
		startTransition(() => setIsReady(true));
	}, []);

	return isReady;
}
