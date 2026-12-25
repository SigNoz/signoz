import { Combobox, ComboboxField } from '@signozhq/ui/combobox';
import type { ComboboxItemType, ComboboxProps } from '@signozhq/ui/combobox';

import { useTagsCommit } from './useTagsCommit';

interface TagsInputProps {
	value: string[];
	onChange: (tags: string[]) => void;
	placeholder: string;
	/** Defaults to `placeholder`. */
	searchPlaceholder?: string;
	/** Matches one separator. An entry may hold several tags. */
	separators?: RegExp;
	/** Returns why a tag is rejected. */
	validate?: (tag: string) => string | undefined;
	/** Called on every commit, with `''` when nothing was rejected. */
	onValidationError?: (message: string) => void;
	id?: string;
	/** Renders the input inside a field. Otherwise pass `ariaLabel`. */
	label?: string;
	labelTooltip?: string;
	error?: string;
	ariaLabel?: string;
	allowClear?: boolean;
	disabled?: boolean;
	disabledTooltip?: string;
	testId?: string;
}

/** Free-form list of tags. Typed text is committed on Enter, separator or blur. */
function TagsInput({
	value,
	onChange,
	placeholder,
	searchPlaceholder = placeholder,
	separators = /,/,
	validate,
	onValidationError,
	id,
	label,
	labelTooltip,
	error,
	ariaLabel,
	allowClear = false,
	disabled = false,
	disabledTooltip,
	testId,
}: TagsInputProps): JSX.Element {
	const { onSelectionChange, onBlur, wrapperProps } = useTagsCommit({
		value,
		onChange,
		separators,
		validate,
		onValidationError,
	});

	const items: ComboboxItemType[] = value.map((tag) => ({
		type: 'item',
		value: tag,
		label: tag,
	}));

	const comboboxProps: ComboboxProps = {
		id,
		testId,
		'aria-label': ariaLabel,
		multiple: true,
		allowCreate: true,
		allowClear,
		disabled,
		disabledTooltip,
		items,
		value,
		onChange: onSelectionChange,
		onBlur,
		placeholder,
		searchInputProps: { placeholder: searchPlaceholder },
		noContent: searchPlaceholder,
	};

	return (
		<div {...wrapperProps}>
			{label === undefined ? (
				<Combobox {...comboboxProps} />
			) : (
				<ComboboxField
					{...comboboxProps}
					label={label}
					labelTooltip={labelTooltip}
					error={error}
				/>
			)}
		</div>
	);
}

export default TagsInput;
