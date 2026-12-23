import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { Typography } from '@signozhq/ui/typography';
import { keepFocus } from 'components/NewSelect/Dropdown/keepFocus';
import OverflowChip from 'components/NewSelect/SelectChip/OverflowChip';
import SelectChip from 'components/NewSelect/SelectChip/SelectChip';
import SelectShell from 'components/NewSelect/SelectShell/SelectShell';
import { useDropdownOpen } from 'components/NewSelect/SelectShell/useDropdownOpen';
import { getOptionId } from 'components/NewSelect/utils';
import { difference } from 'lodash-es';

import FilterOption from './FilterOption';
import { useFilterKeyboard } from './useFilterKeyboard';

import styles from './FilterZone.module.scss';

const getBody = (): HTMLElement => document.body;

export interface MultiSelectFilterOption {
	value: string;
	label: string;
}

interface Props {
	value: string[];
	options: MultiSelectFilterOption[];
	placeholder: string;
	testId: string;
	onChange: (values: string[]) => void;
	// A change made with the dropdown closed (a tag's ×, the clear icon) has no
	// close to run on, so it is committed here instead of staged via onChange.
	onCommit: (values: string[]) => void;
	onDropdownVisibleChange?: (open: boolean) => void;
	disabled?: boolean;
	// With `onSearch` the caller searches: it owns the text and returns the
	// matching options, which are shown as given. Without it, options filter locally.
	searchValue?: string;
	onSearch?: (text: string) => void;
	loading?: boolean;
}

function MultiSelectFilter({
	value,
	options,
	placeholder,
	testId,
	onChange,
	onCommit,
	onDropdownVisibleChange,
	disabled = false,
	searchValue,
	onSearch,
	loading = false,
}: Props): JSX.Element {
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useId();
	const [localText, setLocalText] = useState('');
	const [activeIndex, setActiveIndex] = useState(0);
	const isServerSearch = onSearch !== undefined;
	const searchText = searchValue ?? localText;

	const handleSearchChange = useCallback(
		(text: string): void => {
			setLocalText(text);
			setActiveIndex(0);
			onSearch?.(text);
		},
		[onSearch],
	);

	const handleOpenChange = useCallback(
		(open: boolean): void => {
			setActiveIndex(0);
			if (!open) {
				handleSearchChange('');
			}
			onDropdownVisibleChange?.(open);
		},
		[handleSearchChange, onDropdownVisibleChange],
	);
	const { isOpen, changeOpen } = useDropdownOpen(handleOpenChange);

	// Search results can leave out a selected value; list it so it can be unticked.
	const visibleOptions = useMemo((): MultiSelectFilterOption[] => {
		if (!isServerSearch) {
			const typed = searchText.trim().toLowerCase();
			return options.filter(({ label }) => label.toLowerCase().includes(typed));
		}
		const missing = difference(
			value,
			options.map((option) => option.value),
		).map((selected) => ({ value: selected, label: selected }));
		return [...options, ...missing];
	}, [isServerSearch, options, searchText, value]);

	const handleChange = useCallback(
		(next: string[]): void => {
			if (!isOpen) {
				onCommit(next);
				return;
			}
			onChange(next);
		},
		[isOpen, onChange, onCommit],
	);

	const handleToggle = (toggled: string): void => {
		handleChange(
			value.includes(toggled)
				? value.filter((selected) => selected !== toggled)
				: [...value, toggled],
		);
		if (!isServerSearch) {
			setLocalText('');
		}
	};

	const handleKeyDown = useFilterKeyboard({
		isOpen,
		changeOpen,
		optionCount: visibleOptions.length,
		activeIndex,
		setActiveIndex,
		onToggleActive: () => {
			const active = visibleOptions[activeIndex];
			if (active) {
				handleToggle(active.value);
			}
		},
		onRemoveLast:
			!searchText && value.length > 0
				? (): void => handleChange(value.slice(0, -1))
				: undefined,
	});

	const [firstValue, ...foldedValues] = value;

	return (
		<SelectShell
			rootRef={rootRef}
			inputRef={inputRef}
			testId={testId}
			className={styles.select}
			multiple
			singleLine
			disabled={disabled}
			loading={loading}
			placeholder={placeholder}
			aria-label={placeholder}
			open={isOpen}
			onOpenChange={changeOpen}
			search={{
				text: searchText,
				onChange: (text): void => {
					changeOpen(true);
					handleSearchChange(text);
				},
			}}
			clear={
				value.length > 0
					? { onClear: (): void => handleChange([]), testId: `${testId}-clear` }
					: undefined
			}
			onKeyDown={handleKeyDown}
			popup={{
				listId,
				activeOptionId: getOptionId(listId, activeIndex),
				className: styles.popup,
				getContainer: getBody,
				content: (
					<div
						id={listId}
						className={styles.options}
						role="listbox"
						aria-label={placeholder}
						aria-multiselectable="true"
						onMouseDown={keepFocus}
					>
						{visibleOptions.length === 0 && (
							<div className={styles.noOptions}>
								<Typography
									as="p"
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									textOverflow="wrap"
								>
									No results
								</Typography>
							</div>
						)}
						{visibleOptions.map((option, index) => (
							<FilterOption
								key={option.value}
								id={getOptionId(listId, index)}
								testId={`${testId}-option-${option.value}`}
								label={option.label}
								isSelected={value.includes(option.value)}
								isActive={isOpen && index === activeIndex}
								onActivate={(): void => setActiveIndex(index)}
								onToggle={(): void => handleToggle(option.value)}
							/>
						))}
					</div>
				),
			}}
		>
			{firstValue !== undefined && (
				<>
					<SelectChip
						label={
							options.find((option) => option.value === firstValue)?.label ??
							firstValue
						}
						onRemove={(): void => handleChange(foldedValues)}
					/>
					{foldedValues.length > 0 && (
						<OverflowChip>+ {foldedValues.length} ...</OverflowChip>
					)}
				</>
			)}
		</SelectShell>
	);
}

export default MultiSelectFilter;
