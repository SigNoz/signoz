import type { ReactElement } from 'react';
import { Combobox } from '@signozhq/ui/combobox';
import { Select } from '@signozhq/ui/select';

import { toMenuItems, toRowValue, withSavedValue } from './utils';

export interface ConfigSelectItem<T extends string = string> {
	value: T;
	label: string;
	/** Optional leading icon node rendered before the label. */
	icon?: ReactElement;
	disabled?: boolean;
	/** The reason a disabled item is disabled, shown on hover. */
	tooltip?: string;
	/** Heading the option is listed under; items sharing one are grouped in order. */
	group?: string;
}

interface ConfigSelectProps<T extends string = string> {
	testId: string;
	value: T | undefined;
	placeholder?: string;
	items: ConfigSelectItem<T>[];
	onChange: (value: T) => void;
	/** Filters the items by label as the user types; for long lists. */
	showSearch?: boolean;
}

/**
 * Single-select dropdown for the panel editor's config sections. The menu portals to
 * `document.body` so the surrounding `overflow:auto` pane can't clip it.
 */
function ConfigSelect<T extends string = string>({
	testId,
	value,
	placeholder,
	items: givenItems,
	onChange,
	showSearch,
}: ConfigSelectProps<T>): JSX.Element {
	const items = withSavedValue(givenItems, value);
	const selected = items.find((item) => item.value === value);
	const handleChange = (next: string | undefined): void => {
		const picked = items.find((item) => toRowValue(item.value) === next);
		if (picked) {
			onChange(picked.value);
		}
	};
	const shared = {
		testId,
		value: selected && toRowValue(selected.value),
		placeholder: placeholder ?? 'Select',
		items: toMenuItems(items),
		width: '100%',
		onChange: handleChange,
	};

	return showSearch ? (
		<Combobox {...shared} searchInputProps={{ placeholder: 'Search' }} />
	) : (
		<Select {...shared} />
	);
}

export default ConfigSelect;
