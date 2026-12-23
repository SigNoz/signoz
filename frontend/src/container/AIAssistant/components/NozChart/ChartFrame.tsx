import type { ReactNode } from 'react';
import cx from 'classnames';

import { useVariant } from '../../VariantContext';

import styles from './ChartFrame.module.scss';
import type { ChartFrameSize } from './types';

interface ChartFrameProps {
	children: ReactNode;
	size?: ChartFrameSize;
	testId?: string;
}

export default function ChartFrame({
	children,
	size = 'default',
	testId,
}: ChartFrameProps): JSX.Element {
	const isCompact = useVariant() === 'panel';

	return (
		<div
			className={cx(styles.frame, {
				[styles.tall]: size === 'tall',
				[styles.compact]: isCompact,
				[styles.short]: size === 'short',
			})}
			data-testid={testId}
		>
			{children}
		</div>
	);
}
