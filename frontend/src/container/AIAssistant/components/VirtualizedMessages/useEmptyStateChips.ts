import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { getEmptyStateChips, NO_SURFACE } from 'api/ai-assistant/chat';
import type { ChipDTO } from '@signozhq/noz-client';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { useQueryCallbacks } from 'hooks/useQueryCallbacks';

import { useAssistantPage } from '../../pageContext/hooks/useAssistantPage';
import { reportAssistantError } from '../../utils/reportAssistantError';
import { EMPTY_STATE_CHIPS_FALLBACK } from './emptyStateChipsFallback';

interface UseEmptyStateChipsResult {
	chips: ChipDTO[];
	isLoading: boolean;
}

export function useEmptyStateChips(enabled: boolean): UseEmptyStateChipsResult {
	const assistantPage = useAssistantPage();
	const surface = assistantPage.surface ?? NO_SURFACE;
	const { activeViewPath } = assistantPage;

	// Keyed by tab, so a slow answer for the previous tab never shows on this one.
	const query = useQuery({
		queryKey: [
			REACT_QUERY_KEY.AI_ASSISTANT_EMPTY_STATE_CHIPS,
			surface,
			activeViewPath,
		],
		queryFn: ({ signal }) =>
			getEmptyStateChips({ surface, activeViewPath }, signal),
		enabled,
	});
	const { data, isError, isLoading } = query;

	useQueryCallbacks(query, {
		onError: (err) => reportAssistantError('getEmptyStateChips', err),
	});

	const chips = useMemo(() => {
		if (isError) {
			return EMPTY_STATE_CHIPS_FALLBACK;
		}
		return data ?? [];
	}, [data, isError]);

	return { chips, isLoading };
}
