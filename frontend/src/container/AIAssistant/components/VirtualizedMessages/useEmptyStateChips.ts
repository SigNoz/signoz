import { useMemo } from 'react';
import { useQuery } from 'react-query';

import { getEmptyStateChips } from 'api/ai-assistant/chat';
import type { ChipDTO } from '@signozhq/noz-client';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';

import { useAssistantPageStore } from '../../pageContext/store/useAssistantPageStore';
import { useAssistantSurface } from '../../pageContext/hooks/useAssistantSurface';
import { EMPTY_STATE_CHIPS_FALLBACK } from './emptyStateChipsFallback';

// Unknown to the backend, so it gets the general chips, as V1's `page_type=other` did.
const NO_SURFACE = 'other';

interface UseEmptyStateChipsResult {
	chips: ChipDTO[];
	isLoading: boolean;
}

export function useEmptyStateChips(enabled: boolean): UseEmptyStateChipsResult {
	const surface = useAssistantSurface() ?? NO_SURFACE;
	const activeViewPath = useAssistantPageStore((state) => state.activeViewPath);

	// Keyed by tab, so a slow answer for the previous tab never shows on this one.
	const { data, isError, isLoading } = useQuery(
		[REACT_QUERY_KEY.AI_ASSISTANT_EMPTY_STATE_CHIPS, surface, activeViewPath],
		({ signal }) => getEmptyStateChips({ surface, activeViewPath }, signal),
		{ enabled },
	);

	const chips = useMemo(() => {
		if (isError) {
			return EMPTY_STATE_CHIPS_FALLBACK;
		}
		return data ?? [];
	}, [data, isError]);

	return { chips, isLoading };
}
