import { useState } from 'react';
import { SpanV3 } from 'types/api/trace/getTraceV3';

/** The span shown last while the drawer is open, held until the next one loads. */
export function useLastShownSpan(
	currentSpan: SpanV3 | undefined,
	isOpen: boolean,
): SpanV3 | undefined {
	const [lastShownSpan, setLastShownSpan] = useState<SpanV3>();
	if (currentSpan && currentSpan !== lastShownSpan) {
		setLastShownSpan(currentSpan);
	} else if (!isOpen && lastShownSpan) {
		setLastShownSpan(undefined);
	}
	return lastShownSpan;
}
