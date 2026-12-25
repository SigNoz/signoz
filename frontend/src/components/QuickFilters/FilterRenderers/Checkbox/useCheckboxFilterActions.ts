import {
	IQuickFiltersConfig,
	QuickFilterChangeEventData,
	QuickFiltersSource,
} from 'components/QuickFilters/types';
import { useGetCurrentQuery } from 'hooks/queryBuilder/useGetCurrentQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useStableCallback } from 'hooks/useStableCallback';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { isEqual, isFunction } from 'lodash-es';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import { applyCheckboxToggle, MANAGED_OPERATORS } from './checkboxFilterQuery';
import { clearFilterFromQuery } from '../shared/filterQuery';
import { CheckedState } from '../../types';
import { SectionType } from './v2/itemRules';

interface UseCheckboxFilterActionsProps {
	filter: IQuickFiltersConfig;
	quickFilterSource: QuickFiltersSource;
	attributeValues: string[];
	activeQueryIndex: number;
	onFilterChange?: ((query: Query) => void) | null;
	onQuickFilterChange?: (data: QuickFilterChangeEventData) => void;
}

interface UseCheckboxFilterActionsReturn {
	onChange: (
		value: string,
		checked: boolean,
		isOnlyOrAllClicked: boolean,
		previousState?: CheckedState,
		sectionType?: SectionType,
	) => void;
	onClear: () => void;
}

/**
 * Wires the pure checkbox query algebra to query-builder dispatch: the
 * caller-provided `onFilterChange` when present, otherwise a URL redirect.
 */
function useCheckboxFilterActions({
	filter,
	quickFilterSource,
	attributeValues,
	activeQueryIndex,
	onFilterChange,
	onQuickFilterChange,
}: UseCheckboxFilterActionsProps): UseCheckboxFilterActionsReturn {
	const { redirectWithQueryBuilderData } = useQueryBuilder();
	const getCurrentQuery = useGetCurrentQuery();

	const dispatch = (query: Query): void => {
		if (onFilterChange && isFunction(onFilterChange)) {
			onFilterChange(query);
		} else {
			redirectWithQueryBuilderData(query);
		}
	};

	const onChange = useStableCallback(
		(
			value: string,
			checked: boolean,
			isOnlyOrAllClicked: boolean,
			previousState?: CheckedState,
			sectionType?: SectionType,
		): void => {
			const updatedQuery = applyCheckboxToggle({
				currentQuery: getCurrentQuery(),
				activeQueryIndex,
				filter,
				quickFilterSource,
				attributeValues,
				value,
				checked,
				isOnlyOrAllClicked,
				previousState,
				sectionType,
			});

			dispatch(updatedQuery);

			if (onQuickFilterChange) {
				const queryData =
					getActiveBuilder(updatedQuery).queryData[activeQueryIndex];
				const expression = queryData?.filter?.expression || '';
				const filterItemKeys = (queryData?.filters?.items || [])
					.map((item) => item.key?.key)
					.filter((key): key is string => !!key);

				onQuickFilterChange({
					filterKey: filter.attributeKey.key,
					expression,
					filterItemKeys,
				});
			}
		},
	);

	const onClear = useStableCallback((): void => {
		const currentQuery = getCurrentQuery();
		const clearedQuery = clearFilterFromQuery({
			currentQuery,
			filterKey: filter.attributeKey.key,
			activeQueryIndex,
			operators: MANAGED_OPERATORS,
		});
		// Nothing to clear; no dispatch
		if (isEqual(clearedQuery, currentQuery)) {
			return;
		}
		dispatch(clearedQuery);
	});

	return { onChange, onClear };
}

export default useCheckboxFilterActions;
