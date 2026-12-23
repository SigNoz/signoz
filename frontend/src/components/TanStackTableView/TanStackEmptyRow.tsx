import type { TableRowContext } from './types';

import tableStyles from './TanStackTable.module.scss';

function TanStackEmptyRow<TData, TItemKey = string>({
	context,
}: {
	context?: TableRowContext<TData, TItemKey>;
}): JSX.Element | null {
	if (context?.emptyContent === undefined) {
		return null;
	}

	return (
		<tbody>
			<tr data-testid="tanstack-empty-row">
				<td colSpan={context.colCount} className={tableStyles.tableCell}>
					{context.emptyContent}
				</td>
			</tr>
		</tbody>
	);
}

export default TanStackEmptyRow;
