import { useTemplatePreview } from 'api/notificationTemplates/useTemplatePreview';

import useNotificationBody from './useNotificationBody';
import useTemplateRule from './useTemplateRule';

/**
 * Why the rule can't be saved because of its template, if it can't. Shares the
 * editor's preview query, so it adds no request of its own.
 */
function useTemplateErrorMessage(
	isTemplateEnabled: boolean,
): string | undefined {
	const notificationBody = useNotificationBody();
	const { ruleWithBody, debouncedBody } = useTemplateRule(notificationBody);
	const hasBody = debouncedBody.trim() !== '';
	const { data } = useTemplatePreview(
		{ rule: ruleWithBody, options: { status: 'firing' } },
		{ enabled: isTemplateEnabled && hasBody },
	);

	if (!isTemplateEnabled) {
		return undefined;
	}
	if (notificationBody.trim() === '') {
		return 'Write a notification message first.';
	}
	// The preview keeps its last answer while disabled; an empty body has none.
	const errors = (hasBody && data?.data.errors) || [];
	if (errors.length === 0) {
		return undefined;
	}
	const [first] = errors;
	return errors.length === 1
		? `Fix the notification message first: ${first.message}`
		: `Fix the ${errors.length} errors in the notification message first.`;
}

export default useTemplateErrorMessage;
