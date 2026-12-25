import { useMemo } from 'react';
import { IQuickFiltersConfig } from 'components/QuickFilters/types';

import { deriveCheckboxState } from './checkboxFilterQuery';
import { useFieldFilterItems } from './useFieldFilterItems';

interface UseCheckboxFilterStateProps {
	filter: IQuickFiltersConfig;
	attributeValues: string[];
	activeQueryIndex: number;
}

interface UseCheckboxFilterStateReturn {
	currentFilterState: Record<string, boolean>;
	isFilterDisabled: boolean;
	isMultipleValuesTrueForTheKey: boolean;
}

export const FILTER_DISABLED_REASON =
	'This attribute is used more than once in the filter bar';

/**
 * Reads the active query and derives the per-value checked state for this
 * attribute, whether the filter is disabled (same key used more than once in
 * the filter bar), and whether more than one value is currently selected.
 */
function useCheckboxFilterState({
	filter,
	attributeValues,
	activeQueryIndex,
}: UseCheckboxFilterStateProps): UseCheckboxFilterStateReturn {
	const filterItems = useFieldFilterItems({
		fieldKey: filter.attributeKey.key,
		activeQueryIndex,
	});

	// derive the state of each filter key here and keep it in sync with current query
	const currentFilterState = useMemo(
		() =>
			deriveCheckboxState({
				attributeValues,
				filterItems,
				filterKey: filter.attributeKey.key,
			}),
		[attributeValues, filterItems, filter.attributeKey],
	);

	// disable the filter when there are multiple entries of the same attribute key present in the filter bar
	const isFilterDisabled = filterItems.length > 1;

	// whether the current filter has multiple values to its name in the key op value section
	const isMultipleValuesTrueForTheKey =
		Object.values(currentFilterState).filter((val) => val).length > 1;

	return {
		currentFilterState,
		isFilterDisabled,
		isMultipleValuesTrueForTheKey,
	};
}

export default useCheckboxFilterState;
