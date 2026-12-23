import type { ReactNode } from 'react';
import cx from 'classnames';

import styles from './SelectChip.module.scss';

interface OverflowChipProps {
	children: ReactNode;
}

/** Stands for the selected values the control has no room for. */
function OverflowChip({ children }: OverflowChipProps): JSX.Element {
	return <span className={cx(styles.chip, styles.isOverflow)}>{children}</span>;
}

export default OverflowChip;
