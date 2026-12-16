import { useMemo, useState } from 'react';
import TanStackTable from 'components/TanStackTableView';
import type { SortState } from 'components/TanStackTableView/types';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { useTimezone } from 'providers/Timezone';

import {
	DEFAULT_TEMPLATE_SORT,
	getTemplateLibraryColumns,
	sortTemplates,
	TEMPLATE_LIBRARY_PAGE_SIZE,
} from './templatesLibraryTable.config';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryTableProps {
	templates: NotificationTemplate[];
	onApply: (template: NotificationTemplate) => void;
}

/** Templates by name and last update; a row click uses that template. */
function TemplatesLibraryTable({
	templates,
	onApply,
}: TemplatesLibraryTableProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const [sort, setSort] = useState<SortState>(DEFAULT_TEMPLATE_SORT);
	const [page, setPage] = useState(1);

	const columns = useMemo(
		() => getTemplateLibraryColumns(formatTimezoneAdjustedTimestamp),
		[formatTimezoneAdjustedTimestamp],
	);
	const pageRows = useMemo(
		() =>
			sortTemplates(templates, sort).slice(
				(page - 1) * TEMPLATE_LIBRARY_PAGE_SIZE,
				page * TEMPLATE_LIBRARY_PAGE_SIZE,
			),
		[templates, sort, page],
	);

	return (
		<div className={styles.table}>
			<TanStackTable<NotificationTemplate>
				data={pageRows}
				columns={columns}
				getRowKey={(row): string => row.id}
				getRowTestId={(row): string => `template-library-row-${row.id}`}
				onRowClick={onApply}
				onSort={(next): void => setSort(next ?? DEFAULT_TEMPLATE_SORT)}
				pagination={{
					total: templates.length,
					defaultLimit: TEMPLATE_LIBRARY_PAGE_SIZE,
					showPageSize: false,
					showTotalCount: true,
					onPageChange: setPage,
				}}
				enableAlternatingRowColors
				disableVirtualScroll
				plainTextCellLineClamp={1}
				testId="template-library-table"
			/>
		</div>
	);
}

export default TemplatesLibraryTable;
