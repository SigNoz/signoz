import { useCallback, useMemo, useRef } from 'react';
import { Combobox } from '@signozhq/ui/combobox';

import type { AuthZSelectProps } from './types';
import { toComboboxItem } from './utils';

const SEARCH_INPUT_PROPS = { placeholder: 'Search...' };

/**
 * A multiple select whose options and selected tags explain why they are
 * locked: a denial on the red tooltip, or that the check is still running.
 * Feed it from `useLinkPickerAccess`.
 */
function AuthZSelect({
	options,
	value,
	onChange,
	placeholder,
	maxTagCount,
	maxTagTextLength,
	tagRender,
	status,
	loading,
	disabled = false,
	disabledTooltip,
	notFoundContent,
	onDropdownVisibleChange,
	style,
	'data-testid': testId,
	...triggerProps
}: AuthZSelectProps): JSX.Element {
	const hasOptionsShownRef = useRef(false);
	const items = useMemo(
		() => options.map((option) => toComboboxItem(option, maxTagTextLength)),
		[options, maxTagTextLength],
	);

	const handleRenderedItemsChange = useCallback(
		(values: string[]): void => {
			const hasOptionsShown = values.length > 0;
			if (hasOptionsShown !== hasOptionsShownRef.current) {
				hasOptionsShownRef.current = hasOptionsShown;
				onDropdownVisibleChange?.(hasOptionsShown);
			}
		},
		[onDropdownVisibleChange],
	);

	return (
		<div style={style} data-testid={testId}>
			<Combobox
				{...triggerProps}
				multiple
				items={items}
				value={value}
				onChange={onChange}
				placeholder={placeholder}
				searchInputProps={SEARCH_INPUT_PROPS}
				maxDisplayedPills={tagRender ? 0 : maxTagCount}
				aria-invalid={status === 'error' || undefined}
				loading={loading}
				disabled={disabled}
				disabledTooltip={disabledTooltip}
				noContent={notFoundContent}
				onRenderedItemsChange={handleRenderedItemsChange}
				width="100%"
			/>
		</div>
	);
}

export default AuthZSelect;
