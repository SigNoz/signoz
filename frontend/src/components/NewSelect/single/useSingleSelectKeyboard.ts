import { type KeyboardEvent, useCallback } from 'react';

import { stepIndex } from '../optionRows';
import type { OptionData } from '../types';
import { SPACEKEY } from '../utils';

interface UseSingleSelectKeyboardArgs {
	isOpen: boolean;
	changeOpen: (open: boolean) => void;
	options: OptionData[];
	activeIndex: number;
	setActiveIndex: (index: number) => void;
	onSelect: (option: OptionData) => void;
}

export function useSingleSelectKeyboard({
	isOpen,
	changeOpen,
	options,
	activeIndex,
	setActiveIndex,
	onSelect,
}: UseSingleSelectKeyboardArgs): (event: KeyboardEvent) => void {
	return useCallback(
		(event) => {
			if (!isOpen) {
				if (['ArrowDown', 'ArrowUp', 'Tab'].includes(event.key)) {
					event.preventDefault();
					changeOpen(true);
				}
				return;
			}

			const activeOption = options[activeIndex];

			switch (event.key) {
				case 'ArrowDown':
				case 'ArrowUp':
				case 'Tab': {
					event.preventDefault();
					const isBackwards =
						event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey);
					setActiveIndex(
						stepIndex(activeIndex, isBackwards ? -1 : 1, options.length),
					);
					break;
				}

				case 'Enter':
					event.preventDefault();
					if (activeOption) {
						onSelect(activeOption);
					}
					break;

				case SPACEKEY:
					if (activeOption) {
						event.preventDefault();
						onSelect(activeOption);
					}
					break;

				case 'Escape':
					event.preventDefault();
					event.stopPropagation();
					changeOpen(false);
					break;

				default:
					break;
			}
		},
		[isOpen, changeOpen, options, activeIndex, setActiveIndex, onSelect],
	);
}
