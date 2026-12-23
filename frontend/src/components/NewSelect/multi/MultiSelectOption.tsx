import type { MouseEvent } from 'react';
import { Checkbox } from '@signozhq/ui/checkbox';
import cx from 'classnames';

import HighlightedText from '../Dropdown/HighlightedText';
import OptionBadge from '../Dropdown/OptionBadge';
import { useActiveRowScroll } from '../Dropdown/useActiveRowScroll';
import TruncatedTooltip from '../TruncatedTooltip';
import type { OptionData } from '../types';

interface MultiSelectOptionProps {
	id: string;
	option: OptionData;
	searchText: string;
	isSelected: boolean;
	isActive: boolean;
	/** What the button that selects this row alone says; no button without it. */
	onlyLabel?: 'Only' | 'All';
	onActivate: () => void;
	onToggle: (option: OptionData) => void;
	onSelectOnly: (option: OptionData) => void;
}

function MultiSelectOption({
	id,
	option,
	searchText,
	isSelected,
	isActive,
	onlyLabel,
	onActivate,
	onToggle,
	onSelectOnly,
}: MultiSelectOptionProps): JSX.Element {
	const rowRef = useActiveRowScroll(isActive);

	const handleOnlyClick = (event: MouseEvent): void => {
		event.stopPropagation();
		onSelectOnly(option);
	};

	return (
		<TruncatedTooltip title={option.label}>
			{(textRef): JSX.Element => (
				<div
					ref={rowRef}
					id={id}
					className={cx('option-item', {
						selected: isSelected,
						active: isActive,
					})}
					data-testid={`option-item-${option.value}`}
					role="option"
					aria-selected={isSelected}
					aria-disabled={option.disabled}
					onMouseEnter={onActivate}
					onClick={(): void => onToggle(option)}
				>
					<div className="option-checkbox">
						<Checkbox color="primary" value={isSelected} tabIndex={-1} />
					</div>
					<div className="option-content">
						<span ref={textRef} className="option-label-text">
							<HighlightedText text={option.label} searchText={searchText} />
						</span>
						<OptionBadge type={option.type} />
						{onlyLabel && !option.disabled && (
							<button
								type="button"
								className="only-btn"
								tabIndex={-1}
								onClick={handleOnlyClick}
							>
								{onlyLabel}
							</button>
						)}
						{/* The row takes the click: it toggles too. */}
						<button type="button" className="toggle-btn" tabIndex={-1}>
							Toggle
						</button>
					</div>
				</div>
			)}
		</TruncatedTooltip>
	);
}

export default MultiSelectOption;
