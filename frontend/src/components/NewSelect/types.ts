import type { AriaAttributes, ReactNode } from 'react';

import type { SelectPlacement } from './SelectShell/types';

export interface OptionData {
	label: string;
	value?: string;
	disabled?: boolean;
	options?: OptionData[];
	type?: 'defined' | 'custom' | 'regex';
}

export interface OptionSection {
	label: string;
	options: OptionData[];
}

/** The dropdown's rows, split by where they render. */
export interface OptionRows {
	/** Rows above the sections: typed values, then the options without a section. */
	topOptions: OptionData[];
	sections: OptionSection[];
	/** Every row in render order; the active index points into it. */
	flatOptions: OptionData[];
}

export interface MultiOptionRows extends OptionRows {
	/** Whether the ALL row leads the list, at index 0 of `flatOptions`. */
	hasAllRow: boolean;
	isEveryRowSelected: boolean;
}

/** A selected value folded into the `+N` chip. */
export interface OmittedValue {
	label: string;
	value: string;
}

export interface DropdownStatusProps {
	loading?: boolean;
	noDataMessage?: string;
	errorMessage?: string | null;
	waitingMessage?: string;
	onRetry?: () => void;
	showRetryButton?: boolean;
	showIncompleteDataMessage?: boolean;
}

interface CustomSelectBaseProps
	extends
		DropdownStatusProps,
		Pick<
			AriaAttributes,
			'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'
		> {
	id?: string;
	'data-testid'?: string;
	className?: string;
	placeholder?: string;
	options?: OptionData[];
	onSearch?: (value: string) => void;
	onClear?: () => void;
	allowClear?: boolean;
	/** Drops the control's border and background, for one inside a framed row. */
	borderless?: boolean;
	placement?: SelectPlacement;
	/** Renders the dropdown into another element. By default it stays next to the control. */
	getPopupContainer?: (trigger: HTMLElement) => HTMLElement;
	isDynamicVariable?: boolean;
}

export interface CustomSelectProps extends CustomSelectBaseProps {
	value?: string;
	onChange?: (value: string | undefined, option: OptionData | undefined) => void;
}

export interface CustomMultiSelectProps extends CustomSelectBaseProps {
	value?: string[] | string;
	onChange?: (values: string[], options: OptionData[]) => void;
	enableAllSelection?: boolean;
	maxTagCount?: number;
	maxTagTextLength?: number;
	maxTagPlaceholder?: (omitted: OmittedValue[]) => ReactNode;
	onDropdownVisibleChange?: (open: boolean) => void;
	showLabels?: boolean;
	preserveOptionOrder?: boolean;
	enableRegexOption?: boolean;
}
