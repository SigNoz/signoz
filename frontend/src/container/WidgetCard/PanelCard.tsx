import { Card, CardProps } from 'antd';
import cx from 'classnames';
import { PANEL_TYPES } from 'constants/queryBuilder';

import styles from './PanelCard.module.scss';

type PanelCardProps = CardProps & {
	$panelType: PANEL_TYPES;
	isDarkMode: boolean;
	'data-testid'?: string;
};

function PanelCard({
	$panelType,
	isDarkMode,
	className,
	...props
}: PanelCardProps): JSX.Element {
	return (
		<Card
			{...props}
			className={cx(
				styles.card,
				{
					[styles.isLightMode]: !isDarkMode,
					[styles.isTable]: $panelType === PANEL_TYPES.TABLE,
				},
				className,
			)}
		/>
	);
}

export default PanelCard;
