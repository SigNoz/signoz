import type { QueryClient } from 'react-query';
import {
	getListNotificationTemplatesQueryKey,
	invalidateListNotificationTemplates,
} from 'api/generated/services/notificationtemplates';
import type {
	RenderErrorResponseDTO,
	RuletypesAlertTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import ROUTES from 'constants/routes';
import {
	buildNotificationTemplateDeletePermission,
	buildNotificationTemplateReadPermission,
	buildNotificationTemplateUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/notification-template.permissions';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { matchRoute } from 'lib/router/matchRoute';
import { navigate } from 'lib/router/navigation';
import { toAPIError } from 'utils/errorUtils';
import { openInNewTab } from 'utils/navigation';

import { NOTIFICATION_TEMPLATES_LIST_ROUTE, SIGNAL_LABEL } from './constants';
import type { NotificationTemplate } from './types';

export const getDefaultBadgeTooltip = (
	alertType: RuletypesAlertTypeDTO,
): string =>
	`Fills the notification body of new ${SIGNAL_LABEL[alertType]} alert rules.`;

export const templateReadChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateReadPermission(id),
];

export const templateUpdateChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateUpdatePermission(id),
];

export const templateDeleteChecks = (id: string): BrandedPermission[] => [
	buildNotificationTemplateDeletePermission(id),
];

export const filterTemplates = (
	templates: NotificationTemplate[],
	search: string,
): NotificationTemplate[] => {
	const needle = search.trim().toLowerCase();
	if (!needle) {
		return templates;
	}
	return templates.filter(({ name, description = '' }) =>
		`${name} ${description}`.toLowerCase().includes(needle),
	);
};

export const getTemplateSortValue = (
	template: NotificationTemplate,
	columnName: string,
): string | number => {
	switch (columnName) {
		case 'name':
			return template.name.toLowerCase();
		case 'createdAt':
			return template.createdAt ? new Date(template.createdAt).getTime() : 0;
		case 'updatedAt':
			return template.updatedAt ? new Date(template.updatedAt).getTime() : 0;
		default:
			return '';
	}
};

const [TEMPLATES_QUERY_KEY] = getListNotificationTemplatesQueryKey();

/**
 * Run after any write. A write can move the default flag to or from another
 * template, and the form copies its first values from the cache, so every cached
 * template is dropped rather than refetched behind the form.
 */
export const refreshTemplates = async (
	queryClient: QueryClient,
): Promise<void> => {
	await invalidateListNotificationTemplates(queryClient);
	queryClient.removeQueries({
		predicate: ({ queryKey }) =>
			String(queryKey[0]).startsWith(`${TEMPLATES_QUERY_KEY}/`),
	});
};

export const templateErrorMessage = (error: unknown): string =>
	toAPIError(error as ErrorType<RenderErrorResponseDTO>).getErrorMessage();

export const templateIdFromPath = (pathname: string): string =>
	matchRoute<'templateId'>(pathname, ROUTES.NOTIFICATION_TEMPLATES_EDIT)?.params
		.templateId ?? '';

export const templateIdFromRoute = (router: {
	matchPath: <T extends Record<string, string>>(path: string) => T | null;
}): string =>
	router.matchPath<{ templateId: string }>(ROUTES.NOTIFICATION_TEMPLATES_EDIT)
		?.templateId ?? '';

export const backToTemplates = (): void =>
	navigate(NOTIFICATION_TEMPLATES_LIST_ROUTE, { replace: true });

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

/** A rule keeps a copy of the body, not the template, so a match is by body. */
export const isTemplateInUse = (
	template: NotificationTemplate,
	body: string | undefined,
): boolean => !!body?.trim() && template.body.trim() === body.trim();
