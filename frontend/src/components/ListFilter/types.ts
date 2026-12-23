export interface CreatorOption {
	email: string;
	label: string;
}

export interface UseCreatorOptionsReturn {
	options: CreatorOption[];
	// Set only with `list:user`; without them the options filter locally.
	searchValue?: string;
	onSearch?: (text: string) => void;
	isLoading?: boolean;
}

// The Created-by chip: the creator options and search, plus the selection.
export interface CreatedByFilter extends UseCreatorOptionsReturn {
	value: string[];
	onChange: (emails: string[]) => void;
	// Run a change made with the dropdown closed.
	onCommit: (emails: string[]) => void;
}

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
