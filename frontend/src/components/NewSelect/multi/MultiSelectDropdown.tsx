import { useState } from 'react';
import VirtualList from 'components/VirtualList/VirtualList';

import DropdownFooter from '../Dropdown/DropdownFooter';
import { keepFocus } from '../Dropdown/keepFocus';
import SectionLabel from '../Dropdown/SectionLabel';
import type {
	DropdownStatusProps,
	MultiOptionRows,
	OptionData,
} from '../types';
import { getOptionId, handleScrollToBottom } from '../utils';
import AllOption from './AllOption';
import MultiSelectOption from './MultiSelectOption';

const ROW_HEIGHT = 40;
const MAX_LIST_HEIGHT = 300;
const OVERSCAN = 5;

interface MultiSelectDropdownProps {
	listId: string;
	rows: MultiOptionRows;
	selectedValues: string[];
	searchText: string;
	activeIndex: number;
	onActiveIndexChange: (index: number) => void;
	enableAllSelection: boolean;
	onToggleAll: () => void;
	onToggle: (option: OptionData) => void;
	onSelectOnly: (option: OptionData) => void;
	isDynamicVariable: boolean;
	status: DropdownStatusProps;
}

function MultiSelectDropdown({
	listId,
	rows,
	selectedValues,
	searchText,
	activeIndex,
	onActiveIndexChange,
	enableAllSelection,
	onToggleAll,
	onToggle,
	onSelectOnly,
	isDynamicVariable,
	status,
}: MultiSelectDropdownProps): JSX.Element {
	const [isScrolledToBottom, setIsScrolledToBottom] = useState(false);

	const getOnlyLabel = ({ value }: OptionData): 'Only' | 'All' | undefined => {
		if (!value) {
			return undefined;
		}
		if (selectedValues.length !== 1 || selectedValues[0] !== value) {
			return 'Only';
		}
		return enableAllSelection ? 'All' : undefined;
	};

	const renderList = (
		options: OptionData[],
		firstIndex: number,
		testId?: string,
	): JSX.Element => (
		<VirtualList
			style={{ height: Math.min(MAX_LIST_HEIGHT, options.length * ROW_HEIGHT) }}
			estimatedItemSize={ROW_HEIGHT}
			data={options}
			itemContent={(position, option): JSX.Element => {
				const index = firstIndex + position;
				return (
					<MultiSelectOption
						id={getOptionId(listId, index)}
						option={option}
						searchText={searchText}
						isSelected={selectedValues.includes(option.value ?? '')}
						isActive={index === activeIndex}
						onlyLabel={getOnlyLabel(option)}
						onActivate={(): void => onActiveIndexChange(index)}
						onToggle={onToggle}
						onSelectOnly={onSelectOnly}
					/>
				);
			}}
			overscan={OVERSCAN}
			data-testid={testId}
		/>
	);

	const firstTopIndex = rows.hasAllRow ? 1 : 0;
	let nextIndex = firstTopIndex + rows.topOptions.length;

	return (
		<div
			id={listId}
			className="custom-multiselect-dropdown"
			data-testid="custom-multiselect-dropdown"
			role="listbox"
			aria-multiselectable="true"
			tabIndex={-1}
			onMouseDown={keepFocus}
			onScroll={(event): void =>
				setIsScrolledToBottom(handleScrollToBottom(event))
			}
		>
			{rows.hasAllRow && (
				<AllOption
					id={getOptionId(listId, 0)}
					isSelected={rows.isEveryRowSelected}
					isActive={activeIndex === 0}
					onActivate={(): void => onActiveIndexChange(0)}
					onToggle={onToggleAll}
					isDynamicVariable={isDynamicVariable}
				/>
			)}
			{rows.topOptions.length > 0 && (
				<div className="no-section-options">
					{renderList(rows.topOptions, firstTopIndex, 'custom-multiselect-options')}
				</div>
			)}
			{rows.sections.map((section) => {
				const firstIndex = nextIndex;
				nextIndex += section.options.length;
				return (
					<div className="select-group" key={section.label}>
						<SectionLabel
							label={section.label}
							isDynamicVariable={isDynamicVariable}
						/>
						<div role="group" aria-label={`${section.label} options`}>
							{renderList(section.options, firstIndex)}
						</div>
					</div>
				);
			})}
			<DropdownFooter
				status={status}
				isScrolledToBottom={isScrolledToBottom}
				hasHorizontalKeys
			/>
		</div>
	);
}

export default MultiSelectDropdown;
