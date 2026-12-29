import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import { toAlertTypeDTO } from 'types/api/alerts/convert';

import { useCreateAlertState } from '../../context';

/** The rule's saved or edited body, or its signal's default until there is one. */
function useNotificationBody(): string {
	const { alertType, notificationSettings } = useCreateAlertState();
	const { data } = useListNotificationTemplates({
		alertType: toAlertTypeDTO(alertType),
	});
	const defaultBody = data?.data?.find(({ isDefault }) => isDefault)?.body;

	return notificationSettings.notificationBody ?? defaultBody ?? '';
}

export default useNotificationBody;
