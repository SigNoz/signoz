import { useMemo, useState } from 'react';
import type { SortState } from 'components/TanStackTableView/types';

import type { SortableColumn } from './utils';

// TanStackTable only reports the sort; the rows are ordered here.
export function useSortedRows<TData>(
	rows: TData[],
	columns: SortableColumn<TData>[],
): {
	sortedRows: TData[];
	orderBy: SortState | null;
	onSort: (sort: SortState | null) => void;
} {
	const [orderBy, onSort] = useState<SortState | null>(null);

	const sortedRows = useMemo(() => {
		const compare = columns.find(
			(column) => column.id === orderBy?.columnName,
		)?.compare;
		if (!compare) {
			return rows;
		}
		const direction = orderBy?.order === 'desc' ? -1 : 1;
		return [...rows].sort((a, b) => direction * compare(a, b));
	}, [rows, columns, orderBy]);

	return { sortedRows, orderBy, onSort };
}
