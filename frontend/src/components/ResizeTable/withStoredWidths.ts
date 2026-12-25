import type { ColumnsType } from 'antd/lib/table';
import { getColumnWidth } from 'lib/query/createTableColumnsFromQuery';

export function withStoredWidths(
	columns: ColumnsType,
	columnWidths: Record<string, number> | undefined,
): ColumnsType {
	return columns.map((column) => {
		const dataIndex = 'dataIndex' in column ? column.dataIndex : undefined;
		if (!dataIndex || !columnWidths) {
			return column;
		}
		const width = getColumnWidth(String(dataIndex), columnWidths);
		return width ? { ...column, width } : column;
	});
}
