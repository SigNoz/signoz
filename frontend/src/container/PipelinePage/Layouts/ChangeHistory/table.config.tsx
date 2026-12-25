import TanStackTable from 'components/TanStackTableView';
import type { TableColumnDef } from 'components/TanStackTableView';
import { HistoryData } from 'types/api/pipeline/def';

import DeploymentStage from './DeploymentStage';
import DeploymentTime from './DeploymentTime';

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
	width: { default: '20%', min: 100 },
} as const;

export const changeHistoryColumns: TableColumnDef<HistoryData>[] = [
	{
		...STATIC_COLUMN,
		id: 'version',
		header: 'Version',
		accessorKey: 'version',
		cell: ({ row }): JSX.Element => (
			<TanStackTable.Text>{row.version}</TanStackTable.Text>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'deployStatus',
		header: 'Deployment Stage',
		accessorKey: 'deployStatus',
		cell: ({ row }): JSX.Element => (
			<DeploymentStage deployStatus={row.deployStatus} />
		),
	},
	{
		...STATIC_COLUMN,
		id: 'deployResult',
		header: 'Last Deploy Message',
		accessorKey: 'deployResult',
		cell: ({ row }): JSX.Element => (
			<TanStackTable.Text>{row.deployResult}</TanStackTable.Text>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'createdAt',
		header: 'Last Deployed Time',
		accessorKey: 'createdAt',
		cell: ({ row }): JSX.Element => <DeploymentTime deployTime={row.createdAt} />,
	},
	{
		...STATIC_COLUMN,
		id: 'createdByName',
		header: 'Edited by',
		accessorKey: 'createdByName',
		cell: ({ row }): JSX.Element => (
			<TanStackTable.Text>{row.createdByName}</TanStackTable.Text>
		),
	},
];
