import { buildPermission } from '../utils';
import type { BrandedPermission } from '../types';

// Collection-level. Wildcard selector required for correct response key matching.
export const NotificationTemplateListPermission = buildPermission(
	'list',
	'notification-template:*',
);
export const NotificationTemplateCreatePermission = buildPermission(
	'create',
	'notification-template:*',
);

// Resource-level. Requires a specific template id.
export const buildNotificationTemplateReadPermission = (
	id: string,
): BrandedPermission => buildPermission('read', `notification-template:${id}`);
export const buildNotificationTemplateUpdatePermission = (
	id: string,
): BrandedPermission =>
	buildPermission('update', `notification-template:${id}`);
export const buildNotificationTemplateDeletePermission = (
	id: string,
): BrandedPermission =>
	buildPermission('delete', `notification-template:${id}`);
