import { useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';

/**
 * Whether the placeholder is this component's previous answer. Until a first
 * answer arrives, a placeholder can only come from `useLastVisitData`.
 */
export function useIsPreviousData({
	data,
	isPlaceholderData,
}: Pick<UseQueryResult<unknown>, 'data' | 'isPlaceholderData'>): boolean {
	const [hasAnswered, setHasAnswered] = useState(false);
	if (!hasAnswered && !isPlaceholderData && data !== undefined) {
		setHasAnswered(true);
	}
	return isPlaceholderData && hasAnswered;
}
