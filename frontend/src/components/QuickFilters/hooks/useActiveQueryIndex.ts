import { QuickFiltersSource } from 'components/QuickFilters/types';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilderSelector } from 'hooks/queryBuilder/useQueryBuilderSelector';

/**
 * Resolves which query-builder query index the checkbox filter reads from and
 * writes to.
 *
 * In ListView most sources use index 0; TRACES_EXPLORER and every non-ListView
 * mode track the last focused query.
 */
function useActiveQueryIndex(quickFilterSource: QuickFiltersSource): number {
	return useQueryBuilderSelector(({ lastUsedQuery, panelType }) => {
		const isListView = panelType === PANEL_TYPES.LIST;

		// AI observability builds a single query in the row-level views, so its
		// filters always drive the first one there.
		if (quickFilterSource === QuickFiltersSource.AI_OBSERVABILITY) {
			return isListView || panelType === PANEL_TYPES.TRACE
				? 0
				: lastUsedQuery || 0;
		}

		if (isListView) {
			return quickFilterSource === QuickFiltersSource.TRACES_EXPLORER
				? lastUsedQuery || 0
				: 0;
		}
		return lastUsedQuery || 0;
	});
}

export default useActiveQueryIndex;
