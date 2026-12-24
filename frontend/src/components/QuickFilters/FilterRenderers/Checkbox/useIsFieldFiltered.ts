import { useMemo } from 'react';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { getActiveBuilder } from 'lib/query/builderSlot';

import { isKeyMatch } from './utils';

interface UseIsFieldFilteredProps {
	fieldKey: string;
	activeQueryIndex: number;
}

/**
 * Whether the active query has a clause of any operator on `fieldKey`.
 */
function useIsFieldFiltered({
	fieldKey,
	activeQueryIndex,
}: UseIsFieldFilteredProps): boolean {
	const { currentQuery } = useQueryBuilder();
	const { queryData } = getActiveBuilder(currentQuery);

	return useMemo(
		() =>
			!!queryData?.[activeQueryIndex]?.filters?.items?.some((item) =>
				isKeyMatch(item.key?.key, fieldKey),
			),
		[queryData, activeQueryIndex, fieldKey],
	);
}

export default useIsFieldFiltered;
