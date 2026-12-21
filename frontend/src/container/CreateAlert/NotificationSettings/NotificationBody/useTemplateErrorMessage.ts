import { useCreateAlertState } from 'container/CreateAlert/context';

/** Why the rule can't be saved because of its template, if it can't. */
function useTemplateErrorMessage(enabled: boolean): string | undefined {
	const { notificationSettings } = useCreateAlertState();

	if (enabled && notificationSettings.notificationBody.trim() === '') {
		return 'Write a notification message first.';
	}
	return undefined;
}

export default useTemplateErrorMessage;
