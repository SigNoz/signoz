import type { ColumnsType } from 'antd/lib/table';

import { withStoredWidths } from './withStoredWidths';

/**
 * Columns for the first render, without their default sort: antd reads it on
 * mount only, and this table used to mount without columns, so it never applied.
 */
export function getInitialColumns(
	columns: ColumnsType,
	columnWidths: Record<string, number> | undefined,
): ColumnsType {
	return withStoredWidths(columns, columnWidths).map((column) => ({
		...column,
		defaultSortOrder: undefined,
	}));
}
