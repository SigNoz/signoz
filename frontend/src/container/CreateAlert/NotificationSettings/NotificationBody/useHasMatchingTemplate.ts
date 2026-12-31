import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { isTemplateInUse } from 'pages/AlertList/NotificationTemplates/utils';

/** Whether one of the signal's templates holds this message; undefined until they load. */
function useHasMatchingTemplate(
	body: string,
	alertType: RuletypesAlertTypeDTO,
): boolean | undefined {
	const { data } = useListNotificationTemplates({ alertType });
	return data?.data?.some((template) => isTemplateInUse(template, body));
}

export default useHasMatchingTemplate;
