import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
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

const NOTIFICATION_TEMPLATES_URL = '/api/v2/notification_templates';

/** Prefix of every list key, whatever its filter, so one invalidation covers them. */
export const LIST_NOTIFICATION_TEMPLATES_QUERY_KEY = [
	NOTIFICATION_TEMPLATES_URL,
] as const;

export const notificationTemplateQueryKey = (id: string): readonly string[] => [
	`${NOTIFICATION_TEMPLATES_URL}/${id}`,
];

export const SIGNAL_LABEL: Record<RuletypesAlertTypeDTO, string> = {
	[RuletypesAlertTypeDTO.METRIC_BASED_ALERT]: 'Metrics',
	[RuletypesAlertTypeDTO.LOGS_BASED_ALERT]: 'Logs',
	[RuletypesAlertTypeDTO.TRACES_BASED_ALERT]: 'Traces',
	[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT]: 'AI traces',
	[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT]: 'Exceptions',
};
