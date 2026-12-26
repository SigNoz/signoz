import type { MouseEvent } from 'react';
import { Info } from '@signozhq/icons';
import { Checkbox } from '@signozhq/ui/checkbox';
import TextToolTip from 'components/TextToolTip';
import cx from 'classnames';

import { useActiveRowScroll } from '../Dropdown/useActiveRowScroll';

interface AllOptionProps {
	id: string;
	isSelected: boolean;
	isActive: boolean;
	onActivate: () => void;
	onToggle: () => void;
	isDynamicVariable: boolean;
}

const stopPropagation = (event: MouseEvent): void => event.stopPropagation();

function AllOption({
	id,
	isSelected,
	isActive,
	onActivate,
	onToggle,
	isDynamicVariable,
}: AllOptionProps): JSX.Element {
	const rowRef = useActiveRowScroll(isActive);

	return (
		<>
			<div
				ref={rowRef}
				id={id}
				className={cx('option-item all-option', {
					selected: isSelected,
					active: isActive,
				})}
				data-testid="all-option"
				role="option"
				aria-selected={isSelected}
				onMouseEnter={onActivate}
				onClick={onToggle}
			>
				<div className="option-checkbox">
					<Checkbox color="primary" value={isSelected} tabIndex={-1} />
				</div>
				<div className="option-content">
					<div className="all-option-text">ALL</div>
				</div>
				{isDynamicVariable && (
					<div onClick={stopPropagation}>
						<TextToolTip
							text="ALL in dynamic variable = No filter applied (unlike other variable types where ALL sends all selected values). Learn more"
							url="https://signoz.io/docs/userguide/manage-variables/#note-about-all"
							urlText="here"
							useFilledIcon={false}
							outlinedIcon={<Info size={14} className="info-icon" />}
						/>
					</div>
				)}
			</div>
			<div className="divider" data-testid="all-option-divider" />
		</>
	);
}

export default AllOption;
