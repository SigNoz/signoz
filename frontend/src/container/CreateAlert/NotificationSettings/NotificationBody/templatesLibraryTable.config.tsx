import type { TableColumnDef } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import type { SortState } from 'components/TanStackTableView/types';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';

export const TEMPLATE_LIBRARY_PAGE_SIZE = 20;

export const DEFAULT_TEMPLATE_SORT: SortState = {
	columnName: 'updatedAt',
	order: 'desc',
};

const LAST_UPDATED_FORMAT = 'MMM D, YYYY, h:mm A';

export const sortTemplates = (
	templates: NotificationTemplate[],
	{ columnName, order }: SortState,
): NotificationTemplate[] => {
	const direction = order === 'asc' ? 1 : -1;
	const valueOf = (template: NotificationTemplate): string =>
		columnName === 'name' ? template.name.toLowerCase() : template.updatedAt;
	return [...templates].sort(
		(a, b) => direction * valueOf(a).localeCompare(valueOf(b)),
	);
};

export function getTemplateLibraryColumns(
	formatTimezoneAdjustedTimestamp: (date: string, format: string) => string,
): TableColumnDef<NotificationTemplate>[] {
	return [
		{
			id: 'name',
			header: 'Template name',
			accessorKey: 'name',
			width: { default: '100%', min: '200px' },
			enableSort: true,
			enableResize: false,
			enableRemove: false,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.Text
					title={row.name}
					data-testid={`template-library-row-${row.id}-name`}
				>
					{row.name}
				</TanStackTable.Text>
			),
		},
		{
			id: 'updatedAt',
			header: 'Last updated',
			accessorKey: 'updatedAt',
			width: { fixed: '200px' },
			enableSort: true,
			enableResize: false,
			enableRemove: false,
			enableMove: false,
			cell: ({ row }): JSX.Element => (
				<TanStackTable.Text data-testid={`template-library-row-${row.id}-updated`}>
					{formatTimezoneAdjustedTimestamp(row.updatedAt, LAST_UPDATED_FORMAT)}
				</TanStackTable.Text>
			),
		},
	];
}
