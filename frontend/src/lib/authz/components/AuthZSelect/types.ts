import type { AriaAttributes, CSSProperties, ReactNode } from 'react';
import type { LinkAccess } from 'lib/authz/hooks/useLinkPickerAccess/types';

export type AuthZSelectOption = LinkAccess & {
	value: string;
	label: string;
	testId: string;
};

export interface AuthZSelectProps extends AriaAttributes {
	id?: string;
	options: AuthZSelectOption[];
	value?: string[];
	onChange?: (values: string[]) => void;
	placeholder: string;
	/** Chips shown before the rest fold into a `+N` chip. */
	maxTagCount?: number;
	maxTagTextLength?: number;
	/** Set to show the selection as a `+N` chip only. */
	tagRender?: () => ReactNode;
	status?: 'error';
	loading?: boolean;
	disabled?: boolean;
	/** Why the select is disabled. */
	disabledTooltip?: ReactNode;
	notFoundContent?: ReactNode;
	/** Runs when options first show and when none are left, on close or on a search without results. */
	onDropdownVisibleChange?: (open: boolean) => void;
	style?: CSSProperties;
	'data-testid'?: string;
}
