import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import { useIsNotificationTemplateEnabled } from 'hooks/alerts/useIsNotificationTemplateEnabled';
import { toAlertTypeDTO } from 'types/api/alerts/convert';

import { useCreateAlertState } from '../../context';

/**
 * The rule's saved or edited body. Until there is one, its signal's default with
 * notification templates on, and nothing with them off, where the default would
 * replace the message the form shows.
 */
function useNotificationBody(): string {
	const { alertType, notificationSettings } = useCreateAlertState();
	const isTemplateEnabled = useIsNotificationTemplateEnabled();
	const { data } = useListNotificationTemplates(
		{ alertType: toAlertTypeDTO(alertType) },
		{ query: { enabled: isTemplateEnabled } },
	);
	const defaultBody = isTemplateEnabled
		? data?.data?.find(({ isDefault }) => isDefault)?.body
		: undefined;

	return notificationSettings.notificationBody ?? defaultBody ?? '';
}

export default useNotificationBody;
