import type { KeyboardEvent } from 'react';
import { stepIndex } from 'components/NewSelect/optionRows';

interface UseFilterKeyboardArgs {
	isOpen: boolean;
	changeOpen: (open: boolean) => void;
	optionCount: number;
	activeIndex: number;
	setActiveIndex: (index: number) => void;
	onToggleActive: () => void;
	/** Unset while the text in the field is what Backspace deletes. */
	onRemoveLast?: () => void;
}

export function useFilterKeyboard({
	isOpen,
	changeOpen,
	optionCount,
	activeIndex,
	setActiveIndex,
	onToggleActive,
	onRemoveLast,
}: UseFilterKeyboardArgs): (event: KeyboardEvent) => void {
	return (event): void => {
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowUp':
				event.preventDefault();
				if (isOpen) {
					setActiveIndex(
						stepIndex(activeIndex, event.key === 'ArrowUp' ? -1 : 1, optionCount),
					);
				} else {
					changeOpen(true);
				}
				break;

			case 'Enter':
				event.preventDefault();
				onToggleActive();
				break;

			case 'Backspace':
				// A held key that erased the text stops at the selected values.
				if (!event.repeat) {
					onRemoveLast?.();
				}
				break;

			case 'Escape':
				if (isOpen) {
					event.stopPropagation();
					changeOpen(false);
				}
				break;

			default:
				break;
		}
	};
}
