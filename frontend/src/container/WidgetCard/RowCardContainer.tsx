import { ReactNode } from 'react';
import cx from 'classnames';

import styles from './RowCardContainer.module.scss';

interface RowCardContainerProps {
	children: ReactNode;
	className?: string;
	isDarkMode: boolean;
}

function RowCardContainer({
	children,
	className,
	isDarkMode,
}: RowCardContainerProps): JSX.Element {
	return (
		<div
			className={cx(
				styles.container,
				{ [styles.isDarkMode]: isDarkMode },
				className,
			)}
		>
			{children}
		</div>
	);
}

export default RowCardContainer;
