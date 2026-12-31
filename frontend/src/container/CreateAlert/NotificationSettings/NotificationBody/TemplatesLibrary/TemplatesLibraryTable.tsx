import { type Ref, useMemo, useState } from 'react';
import type {
	SortState,
	TanStackTableHandle,
} from 'components/TanStackTableView/types';
import TemplatesTable from 'pages/AlertList/NotificationTemplates/components/TemplatesTable/TemplatesTable';
import {
	templateDescriptionColumn,
	templateNameColumn,
	templateTimeColumn,
} from 'pages/AlertList/NotificationTemplates/table.config';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { useTimezone } from 'providers/Timezone';

import {
	sortTemplates,
	TEMPLATE_LIBRARY_PAGE_SIZE,
} from './templatesLibraryTable.utils';

interface TemplatesLibraryTableProps {
	tableRef: Ref<TanStackTableHandle>;
	templates: NotificationTemplate[];
	ruleBody: string;
	sort: SortState | null;
	onSort: (sort: SortState | null) => void;
	onApply: (template: NotificationTemplate) => void;
}

/** Templates by name, description and last update; a row click uses that template. */
function TemplatesLibraryTable({
	tableRef,
	templates,
	ruleBody,
	sort,
	onSort,
	onApply,
}: TemplatesLibraryTableProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const [page, setPage] = useState(1);
	const [limit, setLimit] = useState(TEMPLATE_LIBRARY_PAGE_SIZE);

	const columns = useMemo(
		() => [
			// The drawer has no Signal or author columns, so the description takes
			// the spare width and the name keeps room for its badges.
			{
				...templateNameColumn({ enableSort: true, ruleBody }),
				width: { default: '360px', min: '240px' },
			},
			{ ...templateDescriptionColumn, width: { default: '100%', min: '160px' } },
			templateTimeColumn(
				'updatedAt',
				'Last Updated',
				formatTimezoneAdjustedTimestamp,
				{ enableSort: true },
			),
		],
		[formatTimezoneAdjustedTimestamp, ruleBody],
	);
	const pageRows = useMemo(
		() => sortTemplates(templates, sort).slice((page - 1) * limit, page * limit),
		[templates, sort, page, limit],
	);

	return (
		<TemplatesTable
			tableRef={tableRef}
			templates={pageRows}
			columns={columns}
			onRowClick={onApply}
			defaultSort={sort}
			onSort={onSort}
			pagination={{
				total: templates.length,
				defaultLimit: TEMPLATE_LIBRARY_PAGE_SIZE,
				showTotalCount: true,
				onPageChange: setPage,
				onLimitChange: setLimit,
			}}
			rowTestIdPrefix="template-library-row"
			testId="template-library-table"
		/>
	);
}

export default TemplatesLibraryTable;
