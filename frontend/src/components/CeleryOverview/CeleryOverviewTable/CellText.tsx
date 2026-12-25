import { Tooltip } from '@signozhq/ui/tooltip';

import styles from './CeleryOverviewTable.module.scss';

export default function CellText({ text }: { text: string }): JSX.Element {
	return (
		<Tooltip side="top" align="start" title={text}>
			<span className={styles.cellText}>{text}</span>
		</Tooltip>
	);
}
