import type { ResizeTableProps } from 'components/ResizeTable';
import { RowData } from 'lib/query/createTableColumnsFromQuery';

export const GRID_TABLE_CONFIG: Omit<
	ResizeTableProps<RowData>,
	'columns' | 'dataSource'
> = {
	size: 'small',
};
