import { useEffect, useRef } from 'react';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { useNotificationTemplates } from 'pages/AlertList/NotificationTemplates/hooks/useNotificationTemplates';

interface DefaultTemplateBodyArgs {
	alertType: RuletypesAlertTypeDTO;
	value: string;
	onChange: (value: string) => void;
}

/**
 * Fills a rule that opens with no body, new or saved, with its signal's
 * default. When the signal changes, the body follows only while it is still
 * an untouched default.
 */
function useDefaultTemplateBody({
	alertType,
	value,
	onChange,
}: DefaultTemplateBodyArgs): void {
	const appliedDefault = useRef<string>();
	const openedEmpty = useRef(value === '');
	const { data } = useNotificationTemplates({ alertType });
	const defaultBody = data?.data.find(({ isDefault }) => isDefault)?.body;

	useEffect(() => {
		if (defaultBody === undefined) {
			return;
		}
		// Clearing a body, saved or defaulted, is an edit, not a reset.
		const untouched =
			appliedDefault.current === undefined
				? openedEmpty.current && value === ''
				: value === appliedDefault.current;
		if (untouched && value !== defaultBody) {
			appliedDefault.current = defaultBody;
			onChange(defaultBody);
		}
	}, [defaultBody, value, onChange]);
}

export default useDefaultTemplateBody;
