import { useQueryBuilderSelector } from 'hooks/queryBuilder/useQueryBuilderSelector';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { TagFilterItem } from 'types/api/queryBuilder/queryBuilderData';

import { isKeyMatch } from './utils';

interface UseFieldFilterItemsArgs {
	fieldKey: string;
	activeQueryIndex: number;
}

const NO_ITEMS: TagFilterItem[] = [];

/** The active query's filter clauses on `fieldKey`. Other edits do not re-render. */
export function useFieldFilterItems({
	fieldKey,
	activeQueryIndex,
}: UseFieldFilterItemsArgs): TagFilterItem[] {
	return useQueryBuilderSelector(({ currentQuery }) => {
		if (!currentQuery) {
			return NO_ITEMS;
		}
		const items =
			getActiveBuilder(currentQuery).queryData?.[activeQueryIndex]?.filters?.items;
		return (
			items?.filter((item) => isKeyMatch(item.key?.key, fieldKey)) ?? NO_ITEMS
		);
	});
}
