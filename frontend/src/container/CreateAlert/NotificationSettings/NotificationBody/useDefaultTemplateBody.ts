import { useEffect, useRef } from 'react';
import type { AlertTypes } from 'types/api/alerts/alertTypes';
import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';

import { TEMPLATE_ALERT_TYPE } from './constants';

interface UseDefaultTemplateBodyArgs {
	alertType: AlertTypes;
	value: string;
	onChange: (value: string) => void;
}

/**
 * Fills a rule that opens with no body, new or saved, with its signal's
 * default. Runs with notification templates off too: the API needs a body.
 * When the signal changes, the body follows only while it is still
 * an untouched default.
 */
function useDefaultTemplateBody({
	alertType,
	value,
	onChange,
}: UseDefaultTemplateBodyArgs): void {
	const appliedDefault = useRef<string>();
	const openedEmpty = useRef(value === '');
	const { data } = useListNotificationTemplates({
		alertType: TEMPLATE_ALERT_TYPE[alertType],
	});
	const defaultBody = data?.data?.find(({ isDefault }) => isDefault)?.body;

	useEffect(() => {
		if (defaultBody === undefined) {
			return;
		}
		// Clearing a body, saved or defaulted, is an edit, not a reset.
		const isUntouched =
			appliedDefault.current === undefined
				? openedEmpty.current && value === ''
				: value === appliedDefault.current;
		if (isUntouched && value !== defaultBody) {
			appliedDefault.current = defaultBody;
			onChange(defaultBody);
		}
	}, [defaultBody, value, onChange]);
}

export default useDefaultTemplateBody;
