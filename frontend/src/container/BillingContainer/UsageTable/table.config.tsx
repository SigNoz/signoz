import { TableColumnDef } from 'components/TanStackTableView/types';

import { UsageRow } from './types';

const column = (
	id: keyof UsageRow,
	header: string,
): TableColumnDef<UsageRow> => ({
	id,
	header,
	accessorKey: id,
	cell: ({ value }): JSX.Element => <span>{String(value)}</span>,
	enableMove: false,
	enableResize: false,
	// Leaves every column to size to its content.
	width: { ignoreLastColumnFill: true },
});

export const columns: TableColumnDef<UsageRow>[] = [
	column('name', ''),
	column('dataIngested', 'Data Ingested'),
	column('pricePerUnit', 'Price per Unit'),
	column('cost', 'Cost'),
];
