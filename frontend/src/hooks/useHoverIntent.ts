import { useCallback, useEffect, useRef } from 'react';

const HOVER_INTENT_MS = 80;

export interface UseHoverIntentReturn {
	onHoverStart: () => void;
	onHoverEnd: () => void;
}

/** Calls `onIntent` once the pointer rests, not when it only passes over. */
export function useHoverIntent(onIntent: () => void): UseHoverIntentReturn {
	const latest = useRef(onIntent);
	latest.current = onIntent;
	const timer = useRef<number | undefined>(undefined);

	const onHoverEnd = useCallback((): void => {
		window.clearTimeout(timer.current);
	}, []);

	const onHoverStart = useCallback((): void => {
		window.clearTimeout(timer.current);
		timer.current = window.setTimeout(() => latest.current(), HOVER_INTENT_MS);
	}, []);

	useEffect(() => onHoverEnd, [onHoverEnd]);

	return { onHoverStart, onHoverEnd };
}
