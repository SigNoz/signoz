import ROUTES from 'constants/routes';
import {
	NotificationChannelCreatePermission,
	NotificationChannelListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/notification-channel.permissions';
import { buildPermission } from 'lib/authz/hooks/useAuthZ/utils';

import { AlertListSubTabs, AlertListTabs } from '../types';

// No notification-template resource is registered yet, so templates borrow the
// channel permissions until the backend adds one.
export const TEMPLATE_LIST_CHECKS = [NotificationChannelListPermission];
export const TEMPLATE_CREATE_CHECKS = [NotificationChannelCreatePermission];
export const TEMPLATE_UPDATE_CHECKS = [
	buildPermission('update', 'notification-channel:*'),
];
export const TEMPLATE_DELETE_CHECKS = [
	buildPermission('delete', 'notification-channel:*'),
];

export const TEMPLATE_SEARCH_KEY = 'search';

export const NOTIFICATION_TEMPLATES_LIST_ROUTE = `${ROUTES.LIST_ALL_ALERT}?tab=${AlertListTabs.CONFIGURATION}&subTab=${AlertListSubTabs.NOTIFICATION_TEMPLATES}`;

export const LIST_NOTIFICATION_TEMPLATES_QUERY_KEY = [
	'/api/v1/notification_templates',
] as const;

export const notificationTemplateQueryKey = (id: string): readonly string[] => [
	`/api/v1/notification_templates/${id}`,
];
