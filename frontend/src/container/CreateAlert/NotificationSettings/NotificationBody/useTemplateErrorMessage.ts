import useNotificationBody from './useNotificationBody';

/** Why the rule can't be saved because of its template, if it can't. */
function useTemplateErrorMessage(enabled: boolean): string | undefined {
	const notificationBody = useNotificationBody();

	if (enabled && notificationBody.trim() === '') {
		return 'Write a notification message first.';
	}
	return undefined;
}

export default useTemplateErrorMessage;
