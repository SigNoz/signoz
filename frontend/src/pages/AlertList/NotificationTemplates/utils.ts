import type { QueryClient } from 'react-query';

import { LIST_NOTIFICATION_TEMPLATES_QUERY_KEY } from './constants';
import type { NotificationTemplate } from './types';

export const filterTemplatesByName = (
	templates: NotificationTemplate[],
	search: string,
): NotificationTemplate[] => {
	const needle = search.trim().toLowerCase();
	if (!needle) {
		return templates;
	}
	return templates.filter((template) =>
		template.name.toLowerCase().includes(needle),
	);
};

export const invalidateListNotificationTemplates = (
	queryClient: QueryClient,
): Promise<void> =>
	queryClient.invalidateQueries({
		queryKey: LIST_NOTIFICATION_TEMPLATES_QUERY_KEY,
	});
