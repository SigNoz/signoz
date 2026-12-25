import type { KeyboardEvent } from 'react';

import { stepIndex } from '../optionRows';
import type { OptionData } from '../types';
import { SPACEKEY } from '../utils';

interface UseMultiSelectKeyboardArgs {
	isOpen: boolean;
	changeOpen: (open: boolean) => void;
	isAllSelected: boolean;
	isSearchEmpty: boolean;
	selectedValues: string[];
	options: OptionData[];
	activeIndex: number;
	setActiveIndex: (index: number) => void;
	hasActiveChip: boolean;
	clearChips: () => void;
	handleChipKey: (event: KeyboardEvent) => boolean;
	onToggle: (option: OptionData) => void;
	onRemove: (values: string[]) => void;
	onAddTyped: () => void;
}

const consume = (event: KeyboardEvent): void => {
	event.preventDefault();
	event.stopPropagation();
};

export function useMultiSelectKeyboard({
	isOpen,
	changeOpen,
	isAllSelected,
	isSearchEmpty,
	selectedValues,
	options,
	activeIndex,
	setActiveIndex,
	hasActiveChip,
	clearChips,
	handleChipKey,
	onToggle,
	onRemove,
	onAddTyped,
}: UseMultiSelectKeyboardArgs): (event: KeyboardEvent) => void {
	const handleRowKey = (event: KeyboardEvent): void => {
		const activeOption = options[activeIndex];

		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowUp':
			case 'Tab': {
				consume(event);
				const isBackwards =
					event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey);
				clearChips();
				setActiveIndex(
					stepIndex(activeIndex, isBackwards ? -1 : 1, options.length),
				);
				break;
			}

			case 'Enter':
				consume(event);
				if (activeOption) {
					onToggle(activeOption);
				} else {
					onAddTyped();
				}
				break;

			case SPACEKEY:
				if (activeOption) {
					consume(event);
					onToggle(activeOption);
				}
				break;

			case 'Backspace':
				// A held key that erased the text stops at the selected values.
				if (isSearchEmpty && selectedValues.length > 0 && !event.repeat) {
					consume(event);
					onRemove(selectedValues.slice(-1));
				}
				break;

			case 'Escape':
				consume(event);
				changeOpen(false);
				break;

			default:
				break;
		}
	};

	return (event): void => {
		const isRemoveKey = event.key === 'Backspace' || event.key === 'Delete';
		if (isAllSelected && isSearchEmpty && isRemoveKey) {
			consume(event);
			return;
		}

		if (handleChipKey(event)) {
			consume(event);
			setActiveIndex(-1);
			return;
		}

		const isVertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
		if (isVertical && (!isOpen || hasActiveChip)) {
			consume(event);
			clearChips();
			changeOpen(true);
			setActiveIndex(0);
			return;
		}

		if (isOpen && !hasActiveChip) {
			handleRowKey(event);
		}
	};
}
