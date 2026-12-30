import {
	type DataViewDTO,
	type SavedViewRefDTO,
	SortDirectionDTO,
} from '@signozhq/noz-client';
import type { UseListViewsResult } from 'hooks/listViews/types';

type ListViews = Pick<
	UseListViewsResult<unknown>,
	'activeView' | 'isCustomActive' | 'isModified'
>;

/** The user's applied saved view; built-in views are presets, so they send none. */
export function toListSavedView({
	activeView,
	isCustomActive,
	isModified,
}: ListViews): SavedViewRefDTO | undefined {
	return isCustomActive && activeView
		? { id: activeView.id, name: activeView.name, dirty: isModified }
		: undefined;
}

type SortOrder = `${SortDirectionDTO}`;

function toSortDirection(order: SortOrder): SortDirectionDTO {
	return order === 'asc' ? SortDirectionDTO.asc : SortDirectionDTO.desc;
}

export function toViewFilter(
	expression: string | undefined,
): DataViewDTO['filter'] {
	return expression ? { expression } : undefined;
}

export function toViewSort(
	name: string,
	order: SortOrder,
): DataViewDTO['sort'] {
	return [{ field: { name }, direction: toSortDirection(order) }];
}
