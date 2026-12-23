import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { isTemplateInUse } from 'pages/AlertList/NotificationTemplates/utils';

/** True once the signal's templates load and none of them holds this message. */
function useIsMessageUnsaved(
	body: string,
	alertType: RuletypesAlertTypeDTO,
): boolean {
	const { data } = useListNotificationTemplates({ alertType });
	const templates = data?.data;
	return (
		!!templates &&
		!!body.trim() &&
		!templates.some((template) => isTemplateInUse(template, body))
	);
}

export default useIsMessageUnsaved;
