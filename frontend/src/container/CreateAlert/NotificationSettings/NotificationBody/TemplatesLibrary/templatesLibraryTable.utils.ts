import { sortByColumn } from 'components/Alerts/utils';
import type { SortState } from 'components/TanStackTableView/types';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { getTemplateSortValue } from 'pages/AlertList/NotificationTemplates/utils';

export const TEMPLATE_LIBRARY_PAGE_SIZE = 20;

export const DEFAULT_TEMPLATE_SORT: SortState = {
	columnName: 'updatedAt',
	order: 'desc',
};

export const sortTemplates = (
	templates: NotificationTemplate[],
	sort: SortState | null,
): NotificationTemplate[] =>
	sortByColumn(templates, sort, getTemplateSortValue);
