import { Tooltip } from '@signozhq/ui/tooltip';
import TanStackTable from 'components/TanStackTableView';

import styles from './TextCell.module.scss';

interface TextCellProps {
	value: string;
}

export function TextCell({ value }: TextCellProps): JSX.Element {
	return (
		<Tooltip title={value}>
			<TanStackTable.Text className={styles.textCell}>{value}</TanStackTable.Text>
		</Tooltip>
	);
}
