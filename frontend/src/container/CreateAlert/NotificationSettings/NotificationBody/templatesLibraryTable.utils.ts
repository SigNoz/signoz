import type { SortState } from 'components/TanStackTableView/types';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';

export const TEMPLATE_LIBRARY_PAGE_SIZE = 20;

export const DEFAULT_TEMPLATE_SORT: SortState = {
	columnName: 'updatedAt',
	order: 'desc',
};

export const sortTemplates = (
	templates: NotificationTemplate[],
	{ columnName, order }: SortState,
): NotificationTemplate[] => {
	const direction = order === 'asc' ? 1 : -1;
	const valueOf = (template: NotificationTemplate): string =>
		columnName === 'name'
			? template.name.toLowerCase()
			: (template.updatedAt ?? '');
	return [...templates].sort(
		(a, b) => direction * valueOf(a).localeCompare(valueOf(b)),
	);
};
