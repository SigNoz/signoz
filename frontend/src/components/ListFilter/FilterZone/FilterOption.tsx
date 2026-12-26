import { Checkbox } from '@signozhq/ui/checkbox';
import { Typography } from '@signozhq/ui/typography';
import { useActiveRowScroll } from 'components/NewSelect/Dropdown/useActiveRowScroll';
import cx from 'classnames';

import styles from './FilterZone.module.scss';

interface Props {
	id: string;
	testId: string;
	label: string;
	isSelected: boolean;
	isActive: boolean;
	onActivate: () => void;
	onToggle: () => void;
}

function FilterOption({
	id,
	testId,
	label,
	isSelected,
	isActive,
	onActivate,
	onToggle,
}: Props): JSX.Element {
	const rowRef = useActiveRowScroll(isActive);

	return (
		<div
			ref={rowRef}
			id={id}
			className={cx(styles.checkOption, {
				[styles.isActive]: isActive,
				[styles.isSelected]: isSelected,
			})}
			data-testid={testId}
			role="option"
			aria-selected={isSelected}
			onMouseEnter={onActivate}
			onClick={onToggle}
		>
			<div className={styles.checkOptionBox}>
				<Checkbox color="primary" value={isSelected} tabIndex={-1} />
			</div>
			<Typography
				as="p"
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				textOverflow="ellipsis"
			>
				{label}
			</Typography>
		</div>
	);
}

export default FilterOption;
