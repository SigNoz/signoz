import { Tooltip } from 'antd';

import styles from './CeleryOverviewTable.module.scss';

export default function CellText({ text }: { text: string }): JSX.Element {
	return (
		<Tooltip placement="topLeft" title={text}>
			<span className={styles.cellText}>{text}</span>
		</Tooltip>
	);
}
