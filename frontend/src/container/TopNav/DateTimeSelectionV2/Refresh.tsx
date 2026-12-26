import { useEffect, useState } from 'react';
import { Clock } from '@signozhq/icons';
import cx from 'classnames';
import { Tooltip } from '@signozhq/ui/tooltip';

import styles from './DateTimeSelectionV2.module.scss';

function RefreshText({
	onLastRefreshHandler,
	refreshButtonHidden,
}: RefreshTextProps): JSX.Element {
	const [refreshText, setRefreshText] = useState<string>('');

	// this is to update the refresh text
	useEffect(() => {
		const interval = setInterval(() => {
			const text = onLastRefreshHandler();
			if (refreshText !== text) {
				setRefreshText(text);
			}
		}, 2000);
		return (): void => {
			clearInterval(interval);
		};
	}, [onLastRefreshHandler, refreshText]);

	return (
		<div
			className={cx(styles.refreshText, {
				[styles.isHidden]: refreshButtonHidden,
			})}
		>
			<Tooltip title={refreshText}>
				<Clock size={12} />
			</Tooltip>
		</div>
	);
}

interface RefreshTextProps {
	onLastRefreshHandler: () => string;
	refreshButtonHidden: boolean;
}

export default RefreshText;
