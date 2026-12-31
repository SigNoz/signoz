import type { ReflectedClauses } from './dsl/filterQuery';
import type { UpdatedWindow } from './dsl/types';

export interface CreatorOption {
	email: string;
	label: string;
}

export interface UseCreatorOptionsArgs {
	currentUserEmail: string;
	// Authors on the loaded page — kept selectable until the org list resolves.
	fallbackEmails: string[];
}

type AllOrNone<T> = T | Partial<Record<keyof T, never>>;

// Server search of creators: all of it with `list:user`, else none and the
// options filter locally.
export type CreatorSearch = AllOrNone<{
	searchValue: string;
	onSearch: (text: string) => void;
	isLoading: boolean;
}>;

export type UseCreatorOptionsReturn = CreatorSearch & {
	options: CreatorOption[];
};

// The Created-by chip: the creator options and search, plus the selection.
export type CreatedByFilter = UseCreatorOptionsReturn & {
	value: string[];
	onChange: (emails: string[]) => void;
	// Run a change made with the dropdown closed.
	onCommit: (emails: string[]) => void;
};

export type FilterAppliedType = 'createdBy' | 'updatedWindow';

// Analytics payload for a chip change (`valueCount` for Created by).
export type FilterAppliedPayload = Record<string, unknown>;

export interface ExtraFiltersApi {
	draft: string;
	/** Replaces the draft and runs it at once. */
	applyDraft: (next: string) => void;
	/** Replaces the draft without running it. */
	setDraft: (next: string) => void;
}

export interface UseFilterZoneDraftArgs {
	query: string;
	onQueryChange: (value: string) => void;
	onFilterApplied?: (
		filterType: FilterAppliedType,
		payload: FilterAppliedPayload,
	) => void;
	onCleared?: () => void;
	onClearAll?: () => void;
}

export interface UseFilterZoneDraftReturn {
	draft: string;
	setDraft: (value: string) => void;
	reflected: ReflectedClauses;
	dirty: boolean;
	isEmpty: boolean;
	run: () => void;
	applyDraft: (next: string) => void;
	handleCreatedByChange: (emails: string[]) => void;
	handleUpdatedChange: (window: UpdatedWindow) => void;
	handleCreatedByCommit: (emails: string[]) => void;
	handleClear: () => void;
}
