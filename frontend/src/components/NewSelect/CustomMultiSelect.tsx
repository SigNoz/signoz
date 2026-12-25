import { useCallback, useId, useMemo, useRef, useState } from 'react';

import MultiSelectChips from './multi/MultiSelectChips';
import MultiSelectDropdown from './multi/MultiSelectDropdown';
import { parseTypedValues } from './multi/typedValues';
import { useChipSelection } from './multi/useChipSelection';
import { useMultiSelectKeyboard } from './multi/useMultiSelectKeyboard';
import { useMultiSelectValues } from './multi/useMultiSelectValues';
import { getMultiRows, getTypedRowIndex } from './optionRows';
import SelectShell from './SelectShell/SelectShell';
import { useDropdownOpen } from './SelectShell/useDropdownOpen';
import type { CustomMultiSelectProps, OptionData } from './types';
import { ALL_SELECTED_VALUE, getOptionId } from './utils';

import './styles.scss';

const NO_OPTIONS: OptionData[] = [];

/** A searchable multi-select that also takes values typed by hand, and an ALL choice. */
function CustomMultiSelect({
	placeholder = 'Search...',
	options = NO_OPTIONS,
	value,
	onChange,
	onSearch,
	onClear,
	allowClear = false,
	enableAllSelection = true,
	preserveOptionOrder = false,
	enableRegexOption = false,
	isDynamicVariable = false,
	maxTagCount,
	maxTagTextLength,
	maxTagPlaceholder,
	showLabels,
	onDropdownVisibleChange,
	placement,
	getPopupContainer,
	'data-testid': testId,
	loading,
	noDataMessage,
	errorMessage,
	waitingMessage,
	onRetry,
	showRetryButton,
	showIncompleteDataMessage,
	...controlProps
}: CustomMultiSelectProps): JSX.Element {
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useId();
	const [inputText, setInputText] = useState('');
	// Unset while the highlight follows what was typed.
	const [movedIndex, setMovedIndex] = useState<number>();
	const searchText = inputText.trim();

	const { selectedValues, isAllSelected, ...selection } = useMultiSelectValues({
		options,
		value,
		onChange,
		enableAllSelection,
	});

	const clearSearch = useCallback((): void => {
		if (inputText) {
			setInputText('');
			onSearch?.('');
		}
	}, [inputText, onSearch]);

	const getVisibleCount = (): number => {
		if (isAllSelected) {
			return 0;
		}
		return maxTagCount
			? Math.min(maxTagCount, selectedValues.length)
			: selectedValues.length;
	};
	const visibleCount = getVisibleCount();

	const handleOpenChange = useCallback(
		(open: boolean): void => {
			setMovedIndex(undefined);
			if (!open) {
				clearSearch();
			}
			onDropdownVisibleChange?.(open);
		},
		[clearSearch, onDropdownVisibleChange],
	);
	const { isOpen, changeOpen } = useDropdownOpen(handleOpenChange);

	const { activeChip, selectedChips, clearChips, handleChipKey } =
		useChipSelection({
			rootRef,
			values: selectedValues,
			visibleCount,
			isOpen,
			isSearchEmpty: !inputText,
			onRemove: selection.remove,
		});

	const rows = useMemo(
		() =>
			getMultiRows({
				options,
				selectedValues,
				searchText,
				isAllSelected,
				enableAllSelection,
				preserveOptionOrder,
				enableRegexOption,
			}),
		[
			options,
			selectedValues,
			searchText,
			isAllSelected,
			enableAllSelection,
			preserveOptionOrder,
			enableRegexOption,
		],
	);
	const activeIndex = movedIndex ?? getTypedRowIndex(rows, searchText);

	const handleSearchChange = (text: string): void => {
		clearChips();
		const typedValues = parseTypedValues(text);
		if (typedValues) {
			selection.add(typedValues);
			clearSearch();
			// So a space after the comma types, and does not toggle a row.
			setMovedIndex(-1);
			return;
		}
		changeOpen(true);
		setInputText(text);
		setMovedIndex(undefined);
		onSearch?.(text.trim());
	};

	const handleToggle = (option: OptionData): void => {
		if (option.value === ALL_SELECTED_VALUE) {
			selection.toggleAll();
		} else {
			selection.toggle(option);
		}
	};

	const afterPress = (): void => {
		clearChips();
		setMovedIndex(-1);
	};

	const handleRemovePress = (): void => {
		inputRef.current?.focus();
		changeOpen(true);
	};

	const handleClear = (): void => {
		selection.commit([]);
		onClear?.();
	};

	const handleKeyDown = useMultiSelectKeyboard({
		isOpen,
		changeOpen,
		isAllSelected,
		isSearchEmpty: !inputText,
		selectedValues,
		options: rows.flatOptions,
		activeIndex,
		setActiveIndex: setMovedIndex,
		hasActiveChip: activeChip >= 0,
		clearChips,
		handleChipKey,
		onToggle: handleToggle,
		onRemove: selection.remove,
		onAddTyped: () => {
			if (searchText) {
				selection.add([searchText]);
				clearSearch();
			}
		},
	});

	const renderSelection = (): JSX.Element | null => {
		if (isAllSelected) {
			return inputText ? null : <div className="all-text">ALL</div>;
		}
		return selectedValues.length > 0 ? (
			<MultiSelectChips
				values={selectedValues}
				visibleCount={visibleCount}
				options={options}
				maxTagTextLength={maxTagTextLength}
				maxTagPlaceholder={maxTagPlaceholder}
				showLabels={showLabels}
				activeChip={activeChip}
				selectedChips={selectedChips}
				onRemove={(removed): void => selection.remove([removed])}
				onRemovePress={handleRemovePress}
			/>
		) : null;
	};

	return (
		<SelectShell
			{...controlProps}
			rootRef={rootRef}
			inputRef={inputRef}
			testId={testId}
			multiple
			singleLine={maxTagCount !== undefined}
			placeholder={placeholder}
			open={isOpen}
			onOpenChange={changeOpen}
			search={{ text: inputText, onChange: handleSearchChange }}
			clear={
				allowClear && selectedValues.length > 0 && !isAllSelected
					? { onClear: handleClear, testId: 'custom-multiselect-clear' }
					: undefined
			}
			onKeyDown={handleKeyDown}
			popup={{
				listId,
				activeOptionId:
					activeIndex >= 0 ? getOptionId(listId, activeIndex) : undefined,
				className: 'custom-multiselect-dropdown-container',
				placement,
				getContainer: getPopupContainer,
				content: (
					<MultiSelectDropdown
						listId={listId}
						rows={rows}
						selectedValues={selectedValues}
						searchText={searchText}
						activeIndex={isOpen ? activeIndex : -1}
						onActiveIndexChange={(index): void => {
							clearChips();
							setMovedIndex(index);
						}}
						enableAllSelection={enableAllSelection}
						onToggleAll={selection.toggleAll}
						onToggle={(option): void => {
							selection.toggle(option);
							afterPress();
						}}
						onSelectOnly={(option): void => {
							selection.selectOnly(option);
							afterPress();
						}}
						isDynamicVariable={isDynamicVariable}
						status={{
							loading,
							noDataMessage,
							errorMessage,
							waitingMessage,
							onRetry,
							showRetryButton,
							showIncompleteDataMessage,
						}}
					/>
				),
			}}
		>
			{renderSelection()}
		</SelectShell>
	);
}

export default CustomMultiSelect;
