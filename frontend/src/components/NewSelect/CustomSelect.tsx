import { useCallback, useId, useMemo, useRef, useState } from 'react';
import cx from 'classnames';

import { getSingleRows, getTypedRowIndex } from './optionRows';
import SelectShell from './SelectShell/SelectShell';
import { useDropdownOpen } from './SelectShell/useDropdownOpen';
import SingleSelectDropdown from './single/SingleSelectDropdown';
import { useSingleSelectKeyboard } from './single/useSingleSelectKeyboard';
import TruncatedTooltip from './TruncatedTooltip';
import type { CustomSelectProps, OptionData } from './types';
import { findOptionLabelText, getOptionId } from './utils';

import './styles.scss';

const NO_OPTIONS: OptionData[] = [];

/** A searchable select that also takes values typed by hand. */
function CustomSelect({
	placeholder = 'Search...',
	options = NO_OPTIONS,
	value,
	onChange,
	onSearch,
	onClear,
	allowClear = false,
	isDynamicVariable = false,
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
}: CustomSelectProps): JSX.Element {
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useId();
	const [inputText, setInputText] = useState('');
	// Unset while the highlight follows what was typed.
	const [movedIndex, setMovedIndex] = useState<number>();
	const searchText = inputText.trim();

	const handleOpenChange = useCallback(
		(open: boolean): void => {
			setMovedIndex(undefined);
			if (!open && inputText) {
				setInputText('');
				onSearch?.('');
			}
		},
		[inputText, onSearch],
	);
	const { isOpen, changeOpen } = useDropdownOpen(handleOpenChange);

	const rows = useMemo(
		() => getSingleRows({ options, value, searchText }),
		[options, value, searchText],
	);
	const activeIndex = movedIndex ?? getTypedRowIndex(rows, searchText);

	const handleSelect = useCallback(
		(option: OptionData): void => {
			if (option.disabled) {
				return;
			}
			onChange?.(option.value, option);
			changeOpen(false);
		},
		[onChange, changeOpen],
	);

	const handleSearchChange = useCallback(
		(text: string): void => {
			changeOpen(true);
			setInputText(text);
			setMovedIndex(undefined);
			onSearch?.(text.trim());
		},
		[changeOpen, onSearch],
	);

	const handleClear = useCallback((): void => {
		onChange?.(undefined, undefined);
		onClear?.();
	}, [onChange, onClear]);

	const handleKeyDown = useSingleSelectKeyboard({
		isOpen,
		changeOpen,
		options: rows.flatOptions,
		activeIndex,
		setActiveIndex: setMovedIndex,
		onSelect: handleSelect,
	});

	return (
		<SelectShell
			{...controlProps}
			rootRef={rootRef}
			inputRef={inputRef}
			testId={testId}
			placeholder={placeholder}
			open={isOpen}
			onOpenChange={changeOpen}
			search={{ text: inputText, onChange: handleSearchChange }}
			clear={
				allowClear && value
					? { onClear: handleClear, testId: 'custom-select-clear' }
					: undefined
			}
			onKeyDown={handleKeyDown}
			popup={{
				listId,
				activeOptionId:
					activeIndex >= 0 ? getOptionId(listId, activeIndex) : undefined,
				className: 'custom-select-dropdown-container',
				placement,
				getContainer: getPopupContainer,
				content: (
					<SingleSelectDropdown
						listId={listId}
						rows={rows}
						value={value}
						searchText={searchText}
						activeIndex={isOpen ? activeIndex : -1}
						onActiveIndexChange={setMovedIndex}
						onSelect={handleSelect}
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
			{value && !inputText && (
				<TruncatedTooltip title={findOptionLabelText(options, value)} side="bottom">
					{(textRef): JSX.Element => (
						<span
							ref={textRef}
							className={cx('option-label-text selected-value', { 'is-open': isOpen })}
						>
							{findOptionLabelText(options, value)}
						</span>
					)}
				</TruncatedTooltip>
			)}
		</SelectShell>
	);
}

export default CustomSelect;
