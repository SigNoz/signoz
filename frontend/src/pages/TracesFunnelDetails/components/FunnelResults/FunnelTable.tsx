import { Tooltip } from '@signozhq/ui/tooltip';
import TanStackTable, {
	type TableColumnDef,
} from 'components/TanStackTableView';
import Empty from 'periscope/components/Empty/Empty';

import solidInfoCircleUrl from '@/assets/Icons/solid-info-circle.svg';

import './FunnelTable.styles.scss';

type FunnelTableRow = Record<string, any>;

interface FunnelTableColumn {
	title: string;
	dataIndex: string;
	key: string;
	render: (value: any) => React.ReactNode;
}

interface FunnelTableProps {
	loading?: boolean;
	data?: FunnelTableRow[];
	columns: FunnelTableColumn[];
	title: string;
	tooltip?: string;
	testId?: string;
}

function FunnelTable({
	loading = false,
	data = [],
	columns = [],
	title,
	tooltip,
	testId,
}: FunnelTableProps): JSX.Element {
	const tableColumns: TableColumnDef<FunnelTableRow>[] = columns.map(
		(column) => ({
			id: column.key,
			accessorKey: column.dataIndex,
			header: column.title,
			cell: ({ value }): React.ReactNode => column.render(value),
			enableMove: false,
			enableResize: false,
			enableRemove: false,
			canBeHidden: false,
			width: { default: `${100 / columns.length}%` },
		}),
	);

	return (
		<div className="funnel-table" data-testid={testId}>
			<div className="funnel-table__header">
				<div className="funnel-table__title">{title}</div>
				<div className="funnel-table__actions">
					<Tooltip title={tooltip ?? null}>
						<img src={solidInfoCircleUrl} alt="info" />
					</Tooltip>
				</div>
			</div>
			<TanStackTable<FunnelTableRow>
				columns={tableColumns}
				data={data}
				isLoading={loading}
				skeletonRowCount={3}
				disableVirtualScroll
			/>
			{!loading && data.length === 0 && <Empty />}
		</div>
	);
}

FunnelTable.defaultProps = {
	loading: false,
	data: [],
	tooltip: '',
	testId: undefined,
};

export default FunnelTable;
