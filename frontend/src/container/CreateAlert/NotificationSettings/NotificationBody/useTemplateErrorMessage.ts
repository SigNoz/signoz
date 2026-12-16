import { useTemplatePreview } from 'api/notificationTemplates/useTemplatePreview';
import { useCreateAlertState } from 'container/CreateAlert/context';

import useTemplateRule from './useTemplateRule';

/**
 * Why the rule can't be saved because of its template, if it can't. Shares the
 * editor's preview query, so it adds no request of its own.
 */
function useTemplateErrorMessage(enabled: boolean): string | undefined {
	const { notificationSettings, isEditMode } = useCreateAlertState();
	const { ruleWithBody, debouncedBody } = useTemplateRule(
		notificationSettings.notificationBody,
	);
	const hasBody = debouncedBody.trim() !== '';
	const { data } = useTemplatePreview(
		{ rule: ruleWithBody, options: { status: 'firing' } },
		{ enabled: enabled && hasBody },
	);

	if (!enabled) {
		return undefined;
	}
	// A saved rule may keep an empty body and its channels' own format; a new
	// rule needs one.
	if (!isEditMode && notificationSettings.notificationBody.trim() === '') {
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
