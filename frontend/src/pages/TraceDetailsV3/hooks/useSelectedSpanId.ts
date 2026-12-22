import { useCallback } from 'react';
import { parseAsString, useQueryState } from 'nuqs';

import { SELECTED_SPAN_ID_PARAM } from '../constants';

/** Not shallow: the thread tab reads `spanId` from the router location. */
export function useSelectedSpanId(): [
	string | null,
	(spanId: string | null) => void,
] {
	const [spanId, setSpanIdParam] = useQueryState(
		SELECTED_SPAN_ID_PARAM,
		parseAsString.withOptions({ shallow: false }),
	);

	const setSpanId = useCallback(
		(next: string | null): void => {
			void setSpanIdParam(next);
		},
		[setSpanIdParam],
	);

	return [spanId, setSpanId];
}
