import { useEffect, useRef, useState } from 'react';
import { useLatest } from 'react-use';

import { SPAN_DEBOUNCE_MS } from './constants';
import { OpenSpan, DebouncedSpan } from './types';
import { isSameSpan } from './utils';

/**
 * The span the drawer loads and renders. Opening, closing and the first step after
 * a pause show at once. In a run of quick steps, the drawer waits until the steps
 * stop, then shows the last one. A pause counts from when the last shown span
 * finished rendering: steps queued behind a slow render are still one run.
 */
export function useDebouncedSpan(open: OpenSpan): DebouncedSpan {
	const latest = useLatest(open);
	const [shown, setShown] = useState(open);
	const [lastStep, setLastStep] = useState({ span: open, at: 0 });
	const shownAt = useRef(0);

	if (!isSameSpan(open, lastStep.span)) {
		const now = Date.now();
		const isOpenOrClose = !open.spanId || !lastStep.span.spanId;
		// The clock starts from 0 on open, so the first step after it is a pause.
		const isPause =
			lastStep.at === 0 ||
			now - Math.max(lastStep.at, shownAt.current) >= SPAN_DEBOUNCE_MS;
		setLastStep({ span: open, at: isOpenOrClose ? 0 : now });
		if (isOpenOrClose || isPause) {
			setShown(open);
		}
	}

	useEffect(() => {
		shownAt.current = Date.now();
	}, [shown]);

	const isDebouncing = !isSameSpan(open, shown);

	useEffect(() => {
		if (!isDebouncing) {
			return undefined;
		}
		const timeoutId = setTimeout(
			() => setShown(latest.current),
			SPAN_DEBOUNCE_MS,
		);
		return (): void => clearTimeout(timeoutId);
	}, [isDebouncing, open.traceId, open.spanId, latest]);

	// Once caught up, the open span's own row stays current across list refetches.
	return isDebouncing ? { ...shown, isDebouncing } : { ...open, isDebouncing };
}
