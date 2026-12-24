import type { TableColumnDef } from 'components/TanStackTableView/types';
import { formatNumericValue } from 'utils/numericUtils';

import type { RowData } from './CeleryOverviewTable';
import CellText from './CellText';
import ErrorProgress from './ErrorProgress';

const column = (
	id: string,
	header: string,
	width: number,
	cell: (value: string | number) => React.ReactNode,
): TableColumnDef<RowData> => ({
	id,
	header,
	accessorFn: (row): string | number => row[id],
	cell: ({ value }): React.ReactNode => cell(value as string | number),
	enableSort: true,
	width: { default: width, min: 100 },
});

const text = (value: string | number): JSX.Element => (
	<CellText text={String(value)} />
);

export const columns: TableColumnDef<RowData>[] = [
	column('service_name', 'SERVICE NAME', 170, text),
	column('span_name', 'SPAN NAME', 270, text),
	column('messaging_system', 'MESSAGING SYSTEM', 190, text),
	column('destination', 'DESTINATION', 175, text),
	column('kind_string', 'KIND', 125, text),
	column('error_percentage', 'ERROR %', 160, (value) => (
		<ErrorProgress value={value} />
	)),
	column('p95_latency', 'LATENCY (P95) in ms', 150, formatNumericValue),
	column('throughput', 'THROUGHPUT (ops/s)', 160, formatNumericValue),
];
