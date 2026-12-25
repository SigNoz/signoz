import type {
	AriaAttributes,
	KeyboardEvent,
	ReactNode,
	RefObject,
} from 'react';

export type SelectPlacement =
	| 'topLeft'
	| 'topRight'
	| 'bottomLeft'
	| 'bottomRight';

export interface SelectShellSearch {
	text: string;
	onChange: (text: string) => void;
}

export interface SelectShellClear {
	onClear: () => void;
	testId?: string;
}

export interface SelectShellPopup {
	content: ReactNode;
	className?: string;
	placement?: SelectPlacement;
	getContainer?: (trigger: HTMLElement) => HTMLElement;
	/** Id of the listbox in `content`. */
	listId: string;
	/** Id of the highlighted option. */
	activeOptionId?: string;
}

export interface SelectShellProps extends Pick<
	AriaAttributes,
	'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'
> {
	rootRef: RefObject<HTMLDivElement | null>;
	inputRef: RefObject<HTMLInputElement | null>;
	id?: string;
	testId?: string;
	className?: string;
	/** Whether the search field follows the value, as chips need, or lies over it. */
	multiple?: boolean;
	/** Keeps the chips on one line; the first ones shrink. */
	singleLine?: boolean;
	borderless?: boolean;
	disabled?: boolean;
	loading?: boolean;
	placeholder?: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	search: SelectShellSearch;
	/** Shows the clear button when set. */
	clear?: SelectShellClear;
	popup: SelectShellPopup;
	onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
	/** What the control shows for the selection; the placeholder shows without it. */
	children?: ReactNode;
}
