import { useState } from 'react';

import DropdownFooter from '../Dropdown/DropdownFooter';
import { keepFocus } from '../Dropdown/keepFocus';
import SectionLabel from '../Dropdown/SectionLabel';
import type { DropdownStatusProps, OptionData, OptionRows } from '../types';
import { getOptionId, handleScrollToBottom } from '../utils';
import SingleSelectOption from './SingleSelectOption';

interface SingleSelectDropdownProps {
	listId: string;
	rows: OptionRows;
	value: string | undefined;
	searchText: string;
	activeIndex: number;
	onActiveIndexChange: (index: number) => void;
	onSelect: (option: OptionData) => void;
	isDynamicVariable: boolean;
	status: DropdownStatusProps;
}

function SingleSelectDropdown({
	listId,
	rows,
	value,
	searchText,
	activeIndex,
	onActiveIndexChange,
	onSelect,
	isDynamicVariable,
	status,
}: SingleSelectDropdownProps): JSX.Element {
	const [isScrolledToBottom, setIsScrolledToBottom] = useState(false);

	const renderOptions = (
		options: OptionData[],
		firstIndex: number,
	): JSX.Element[] =>
		options.map((option, position) => {
			const index = firstIndex + position;
			return (
				<SingleSelectOption
					key={option.value}
					id={getOptionId(listId, index)}
					option={option}
					searchText={searchText}
					isSelected={option.value === value}
					isActive={index === activeIndex}
					onActivate={(): void => onActiveIndexChange(index)}
					onSelect={onSelect}
				/>
			);
		});

	let nextIndex = rows.topOptions.length;

	return (
		<div
			id={listId}
			className="custom-select-dropdown"
			data-testid="custom-select-dropdown"
			role="listbox"
			tabIndex={-1}
			onMouseDown={keepFocus}
			onScroll={(event): void =>
				setIsScrolledToBottom(handleScrollToBottom(event))
			}
		>
			<div className="no-section-options">{renderOptions(rows.topOptions, 0)}</div>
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
							{renderOptions(section.options, firstIndex)}
						</div>
					</div>
				);
			})}
			<DropdownFooter status={status} isScrolledToBottom={isScrolledToBottom} />
		</div>
	);
}

export default SingleSelectDropdown;
