import type { ReactNode } from 'react';

import tableStyles from './TanStackTable.module.scss';

interface TanStackEmptyRowProps {
	colCount: number;
	children: ReactNode;
}

function TanStackEmptyRow({
	colCount,
	children,
}: TanStackEmptyRowProps): JSX.Element {
	return (
		<tbody>
			<tr data-testid="tanstack-empty-row">
				<td colSpan={colCount} className={tableStyles.tableCell}>
					{children}
				</td>
			</tr>
		</tbody>
	);
}

export default TanStackEmptyRow;
