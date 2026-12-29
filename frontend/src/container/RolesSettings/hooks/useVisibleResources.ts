import { useMemo } from 'react';
import { useIsNotificationTemplateEnabled } from 'hooks/alerts/useIsNotificationTemplateEnabled';
import type { AuthZResource } from 'lib/authz/hooks/useAuthZ/types';

import type { ResourcePermissions } from '../types';

const NOTIFICATION_TEMPLATE: AuthZResource = 'notification-template';

/**
 * Leaves out resources whose feature flag is off. Display only: saving sends the
 * full list, so a grant the role already has is kept.
 */
export function useVisibleResources(
	resources: ResourcePermissions[],
): ResourcePermissions[] {
	const isTemplateEnabled = useIsNotificationTemplateEnabled();

	return useMemo(
		() =>
			isTemplateEnabled
				? resources
				: resources.filter(
						({ resourceId }) => resourceId !== NOTIFICATION_TEMPLATE,
					),
		[resources, isTemplateEnabled],
	);
}
