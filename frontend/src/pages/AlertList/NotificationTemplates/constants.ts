import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import ROUTES from 'constants/routes';
import {
	buildNotificationTemplateDeletePermission,
	buildNotificationTemplateReadPermission,
	buildNotificationTemplateUpdatePermission,
	NotificationTemplateCreatePermission,
	NotificationTemplateListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/notification-template.permissions';

import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';

import { AlertListSubTabs, AlertListTabs } from '../types';

export const TEMPLATE_LIST_CHECKS = [NotificationTemplateListPermission];
export const TEMPLATE_CREATE_CHECKS = [NotificationTemplateCreatePermission];
export const templateReadChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateReadPermission(id),
];
export const templateUpdateChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateUpdatePermission(id),
];
export const templateDeleteChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateDeletePermission(id),
];

export const TEMPLATE_SEARCH_KEY = 'search';

export const COLUMN_STORAGE_KEY = 'notification-templates-columns';

export const TEMPLATES_TABLE_QUERY_PARAMS = {
	orderBy: 'orderBy',
} as const;

export const NOTIFICATION_TEMPLATES_LIST_ROUTE = `${ROUTES.LIST_ALL_ALERT}?tab=${AlertListTabs.CONFIGURATION}&subTab=${AlertListSubTabs.NOTIFICATION_TEMPLATES}`;

export const SIGNAL_LABEL: Record<RuletypesAlertTypeDTO, string> = {
	[RuletypesAlertTypeDTO.METRIC_BASED_ALERT]: 'Metrics',
	[RuletypesAlertTypeDTO.LOGS_BASED_ALERT]: 'Logs',
	[RuletypesAlertTypeDTO.TRACES_BASED_ALERT]: 'Traces',
	[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT]: 'AI traces',
	[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT]: 'Exceptions',
};
