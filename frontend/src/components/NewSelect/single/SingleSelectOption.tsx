import cx from 'classnames';

import HighlightedText from '../Dropdown/HighlightedText';
import OptionBadge from '../Dropdown/OptionBadge';
import { useActiveRowScroll } from '../Dropdown/useActiveRowScroll';
import TruncatedTooltip from '../TruncatedTooltip';
import type { OptionData } from '../types';

interface SingleSelectOptionProps {
	id: string;
	option: OptionData;
	searchText: string;
	isSelected: boolean;
	isActive: boolean;
	onActivate: () => void;
	onSelect: (option: OptionData) => void;
}

function SingleSelectOption({
	id,
	option,
	searchText,
	isSelected,
	isActive,
	onActivate,
	onSelect,
}: SingleSelectOptionProps): JSX.Element {
	const rowRef = useActiveRowScroll(isActive);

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
					onClick={(): void => onSelect(option)}
				>
					<div className="option-content">
						<span ref={textRef} className="option-label-text">
							<HighlightedText text={option.label} searchText={searchText} />
						</span>
						<OptionBadge type={option.type} />
					</div>
				</div>
			)}
		</TruncatedTooltip>
	);
}

export default SingleSelectOption;
