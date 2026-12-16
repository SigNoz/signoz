import type { QueryClient } from 'react-query';
import ROUTES from 'constants/routes';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { navigate } from 'lib/router/navigation';
import { openInNewTab } from 'utils/navigation';

import { LIST_NOTIFICATION_TEMPLATES_QUERY_KEY } from './constants';
import type { NotificationTemplate } from './types';

export const filterTemplates = (
	templates: NotificationTemplate[],
	search: string,
): NotificationTemplate[] => {
	const needle = search.trim().toLowerCase();
	if (!needle) {
		return templates;
	}
	return templates.filter(({ name, description }) =>
		`${name} ${description}`.toLowerCase().includes(needle),
	);
};

export const invalidateListNotificationTemplates = (
	queryClient: QueryClient,
): Promise<void> =>
	queryClient.invalidateQueries({
		queryKey: LIST_NOTIFICATION_TEMPLATES_QUERY_KEY,
	});

export const templateEditPath = (templateId: string): string =>
	buildRoutePath(ROUTES.NOTIFICATION_TEMPLATES_EDIT, { templateId });

export const openTemplate = (
	templateId: string,
	options?: { newTab?: boolean },
): void => {
	const path = templateEditPath(templateId);
	if (options?.newTab) {
		openInNewTab(path);
		return;
	}
	navigate(path);
};
