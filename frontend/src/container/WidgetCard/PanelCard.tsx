import type { HTMLAttributes } from 'react';
import cx from 'classnames';
import { PANEL_TYPES } from 'constants/queryBuilder';

import styles from './PanelCard.module.scss';

type PanelCardProps = HTMLAttributes<HTMLDivElement> & {
	$panelType: PANEL_TYPES;
	isDarkMode: boolean;
	'data-testid'?: string;
};

function PanelCard({
	$panelType,
	isDarkMode,
	className,
	children,
	...props
}: PanelCardProps): JSX.Element {
	return (
		<div
			{...props}
			className={cx(
				styles.card,
				{
					[styles.isLightMode]: !isDarkMode,
					[styles.isTable]: $panelType === PANEL_TYPES.TABLE,
				},
				className,
			)}
		>
			<div className={styles.body}>{children}</div>
		</div>
	);
}

export default PanelCard;
