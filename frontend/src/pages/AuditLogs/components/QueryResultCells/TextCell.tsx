import { Tooltip } from '@signozhq/ui/tooltip';
import cx from 'classnames';
import TanStackTable from 'components/TanStackTableView';

import styles from './TextCell.module.scss';

interface TextCellProps {
	value: string;
	displayValue?: string;
	monospace?: boolean;
	testId?: string;
}

export function TextCell({
	value,
	displayValue = value,
	monospace = false,
	testId,
}: TextCellProps): JSX.Element {
	return (
		<Tooltip title={value}>
			<TanStackTable.Text
				className={cx(styles.textCell, { [styles.monospace]: monospace })}
				data-testid={testId}
			>
				{displayValue}
			</TanStackTable.Text>
		</Tooltip>
	);
}
