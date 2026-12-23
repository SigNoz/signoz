import type { ComboboxOptionItemType } from '@signozhq/ui/combobox';
import { ComboboxItemKind } from '@signozhq/ui/combobox';
import { LinkAccessState } from 'lib/authz/hooks/useLinkPickerAccess/types';

import { deniedReason } from '../deniedTooltip';
import type { AuthZSelectOption } from './types';

const truncate = (text: string, maxLength?: number): string =>
	maxLength !== undefined && text.length > maxLength
		? `${text.slice(0, maxLength)}...`
		: text;

export const toComboboxItem = (
	option: AuthZSelectOption,
	maxTagTextLength?: number,
): ComboboxOptionItemType => {
	const item = {
		type: ComboboxItemKind.Item,
		value: option.value,
		label: option.label,
		displayValue: truncate(option.label, maxTagTextLength),
		testId: option.testId,
	};
	if (option.state === LinkAccessState.Allowed) {
		return item;
	}

	const tooltip =
		option.state === LinkAccessState.Denied
			? deniedReason(option.reason)
			: option.reason;

	return {
		...item,
		disabled: true,
		disabledTooltip: tooltip,
		removeDisabled: true,
		removeDisabledTooltip: tooltip,
	};
};
