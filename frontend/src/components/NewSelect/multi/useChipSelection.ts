import {
	type KeyboardEvent,
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from 'react';
import { range } from 'lodash-es';

interface ChipState {
	/** Chip with the keyboard focus, -1 while the search field has it. */
	active: number;
	/** Selected chips, from the one the selection started on to the one it reached. */
	selection?: { anchor: number; end: number };
}

interface UseChipSelectionArgs {
	rootRef: RefObject<HTMLElement | null>;
	values: string[];
	/** How many of the values show a chip; the keyboard reaches only those. */
	visibleCount: number;
	isOpen: boolean;
	isSearchEmpty: boolean;
	onRemove: (values: string[]) => void;
}

interface UseChipSelectionReturn {
	activeChip: number;
	selectedChips: number[];
	clearChips: () => void;
	/** Returns whether the key was for the chips. */
	handleChipKey: (event: KeyboardEvent) => boolean;
}

const NO_CHIP: ChipState = { active: -1 };

const NAVIGATION_KEYS = [
	'ArrowLeft',
	'ArrowRight',
	'ArrowUp',
	'ArrowDown',
	'Home',
	'End',
];

const MODIFIER_KEYS = ['Shift', 'Control', 'Meta', 'Alt'];

const isRemoveKey = (key: string): boolean =>
	key === 'Backspace' || key === 'Delete';

const copyValues = (values: string[]): void => {
	// oxlint-disable-next-line signoz/no-navigator-clipboard
	navigator.clipboard.writeText(values.join(', ')).catch(console.error);
};

/** Moves among the chips with the keyboard, and selects, copies and removes them. */
export function useChipSelection({
	rootRef,
	values,
	visibleCount,
	isOpen,
	isSearchEmpty,
	onRemove,
}: UseChipSelectionArgs): UseChipSelectionReturn {
	const [{ active, selection }, setChips] = useState<ChipState>(NO_CHIP);
	const last = visibleCount - 1;

	const selectedChips = useMemo(
		() =>
			selection
				? range(
						Math.min(selection.anchor, selection.end),
						Math.max(selection.anchor, selection.end) + 1,
					)
				: [],
		[selection],
	);

	const clearChips = useCallback((): void => setChips(NO_CHIP), []);

	const hasSelection = selection !== undefined;
	useEffect(() => {
		if (!hasSelection) {
			return undefined;
		}
		const clearOnOutsideClick = (event: MouseEvent): void => {
			if (
				event.target instanceof Node &&
				!rootRef.current?.contains(event.target)
			) {
				setChips(NO_CHIP);
			}
		};
		document.addEventListener('click', clearOnOutsideClick);
		return (): void => document.removeEventListener('click', clearOnOutsideClick);
	}, [hasSelection, rootRef]);

	const handleSelectionKey = (event: KeyboardEvent): boolean => {
		const isCommand = event.ctrlKey || event.metaKey;

		if (isCommand && event.key === 'a' && visibleCount > 0) {
			setChips({ active, selection: { anchor: 0, end: last } });
			return true;
		}
		if (!selection) {
			return false;
		}

		const selectedValues = selectedChips.map((index) => values[index]);
		if (isCommand && event.key === 'c') {
			copyValues(selectedValues);
			return true;
		}
		if (isCommand && event.key === 'x') {
			copyValues(selectedValues);
			onRemove(selectedValues);
			clearChips();
			return true;
		}
		if (isRemoveKey(event.key)) {
			onRemove(selectedValues);
			clearChips();
			return true;
		}
		return false;
	};

	const handleExtendKey = (event: KeyboardEvent): boolean => {
		if (visibleCount === 0 || (active < 0 && !isSearchEmpty)) {
			return false;
		}

		const from = selection?.end ?? active;
		if (event.key === 'ArrowRight' && selection && from === last) {
			clearChips();
			return true;
		}

		const targets: Record<string, number> = {
			ArrowLeft: from < 0 ? last : Math.max(0, from - 1),
			ArrowRight: Math.min(last, from + 1),
			Home: 0,
			End: last,
		};
		const target = targets[event.key];
		if (target === undefined) {
			return false;
		}
		setChips({
			active: target,
			selection: {
				anchor: selection?.anchor ?? (active < 0 ? target : active),
				end: target,
			},
		});
		return true;
	};

	const handleActiveChipKey = (event: KeyboardEvent): boolean => {
		if (event.key === 'ArrowLeft') {
			setChips({ active: active > 0 ? active - 1 : last });
			return true;
		}
		if (event.key === 'ArrowRight') {
			setChips({ active: active < last ? active + 1 : -1 });
			return true;
		}
		if (isRemoveKey(event.key)) {
			onRemove([values[active]]);
			setChips({ active: Math.min(active, values.length - 2) });
			return true;
		}
		if (event.key === 'Escape') {
			clearChips();
			return true;
		}
		if (event.key.length === 1) {
			clearChips();
		}
		return false;
	};

	const handleEnterChipsKey = (event: KeyboardEvent): boolean => {
		if (!isSearchEmpty || visibleCount === 0) {
			return false;
		}
		if (event.key === 'ArrowLeft' || (event.key === 'Backspace' && !isOpen)) {
			setChips({ active: last });
			return true;
		}
		if (event.key === 'ArrowRight' && isOpen) {
			setChips({ active: 0 });
			return true;
		}
		return false;
	};

	const handleChipKey = (event: KeyboardEvent): boolean => {
		if (MODIFIER_KEYS.includes(event.key)) {
			return false;
		}
		if (handleSelectionKey(event)) {
			return true;
		}
		if (event.shiftKey) {
			return handleExtendKey(event);
		}
		if (selection && !NAVIGATION_KEYS.includes(event.key)) {
			setChips({ active });
		}
		return active >= 0 ? handleActiveChipKey(event) : handleEnterChipsKey(event);
	};

	return { activeChip: active, selectedChips, clearChips, handleChipKey };
}
