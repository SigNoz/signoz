import { useEffect, useState } from 'react';
import { useLatest } from 'react-use';

import { SPAN_DEBOUNCE_MS } from './constants';
import { OpenSpan, DebouncedSpan } from './types';
import { isSameSpan } from './utils';

/**
 * The span the drawer loads and renders. Opening, closing and the first step after
 * a pause show at once. In a run of quick steps, the drawer waits until the steps
 * stop, then shows the last one.
 */
export function useDebouncedSpan(open: OpenSpan): DebouncedSpan {
	const latest = useLatest(open);
	const [shown, setShown] = useState(open);
	const [lastStep, setLastStep] = useState({ span: open, at: 0 });

	if (!isSameSpan(open, lastStep.span)) {
		const now = Date.now();
		const isOpenOrClose = !open.spanId || !lastStep.span.spanId;
		const isPause = now - lastStep.at >= SPAN_DEBOUNCE_MS;
		// The clock starts from 0 on open, so the first step after it is a pause.
		setLastStep({ span: open, at: isOpenOrClose ? 0 : now });
		if (isOpenOrClose || isPause) {
			setShown(open);
		}
	}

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
