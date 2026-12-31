import { useMemo, useState } from 'react';
import { IQuickFiltersConfig } from 'components/QuickFilters/types';

import { DEFAULT_VISIBLE_ITEMS_COUNT } from './constants';
import useIsFieldFiltered from './useIsFieldFiltered';

interface UseCheckboxDisclosureProps {
	filter: IQuickFiltersConfig;
	activeQueryIndex: number;
}

interface UseCheckboxDisclosureReturn {
	isOpen: boolean;
	isSomeFilterPresentForCurrentAttribute: boolean;
	visibleItemsCount: number;
	onToggleOpen: () => void;
	onShowMore: () => void;
}

/**
 * Owns the open/collapsed state of a checkbox filter section and how many
 * values are visible.
 *
 * Auto-opens when the query already has a clause for this attribute, otherwise
 * falls back to `filter.defaultOpen`. An explicit user toggle always wins.
 * Collapsing resets the visible count.
 */
function useCheckboxDisclosure({
	filter,
	activeQueryIndex,
}: UseCheckboxDisclosureProps): UseCheckboxDisclosureReturn {
	// null = no user action, true = user opened, false = user closed
	const [userToggleState, setUserToggleState] = useState<boolean | null>(null);
	const [visibleItemsCount, setVisibleItemsCount] = useState<number>(
		DEFAULT_VISIBLE_ITEMS_COUNT,
	);

	const isSomeFilterPresentForCurrentAttribute = useIsFieldFiltered({
		fieldKey: filter.attributeKey.key,
		activeQueryIndex,
	});

	const isOpen = useMemo(() => {
		// If user explicitly toggled, respect that
		if (userToggleState !== null) {
			return userToggleState;
		}

		// Auto-open if this filter has active filters in the query
		if (isSomeFilterPresentForCurrentAttribute) {
			return true;
		}

		// Otherwise use default behavior (first 2 filters open)
		return filter.defaultOpen;
	}, [
		userToggleState,
		isSomeFilterPresentForCurrentAttribute,
		filter.defaultOpen,
	]);

	const onToggleOpen = (): void => {
		if (isOpen) {
			setUserToggleState(false);
			setVisibleItemsCount(DEFAULT_VISIBLE_ITEMS_COUNT);
		} else {
			setUserToggleState(true);
		}
	};

	const onShowMore = (): void => {
		setVisibleItemsCount((prev) => prev + DEFAULT_VISIBLE_ITEMS_COUNT);
	};

	return {
		isOpen,
		isSomeFilterPresentForCurrentAttribute,
		visibleItemsCount,
		onToggleOpen,
		onShowMore,
	};
}

export default useCheckboxDisclosure;
