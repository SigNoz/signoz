import { useEffect, useRef } from 'react';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { useNotificationTemplates } from 'pages/AlertList/NotificationTemplates/hooks/useNotificationTemplates';

interface DefaultTemplateBodyArgs {
	alertType: RuletypesAlertTypeDTO;
	/** Saved rules keep their own body; only new rules are pre-filled. */
	enabled: boolean;
	value: string;
	onChange: (value: string) => void;
}

/**
 * Pre-fills a new rule with its signal's default body. When the signal
 * changes, the body follows only while it is still an untouched default.
 */
function useDefaultTemplateBody({
	alertType,
	enabled,
	value,
	onChange,
}: DefaultTemplateBodyArgs): void {
	const appliedDefault = useRef<string>();
	const { data } = useNotificationTemplates({ alertType }, { enabled });
	const defaultBody = data?.data.find(({ isDefault }) => isDefault)?.body;

	useEffect(() => {
		if (!enabled || defaultBody === undefined) {
			return;
		}
		// Clearing the body after a default landed is an edit, not a reset.
		const untouched =
			appliedDefault.current === undefined
				? value === ''
				: value === appliedDefault.current;
		if (untouched && value !== defaultBody) {
			appliedDefault.current = defaultBody;
			onChange(defaultBody);
		}
	}, [enabled, defaultBody, value, onChange]);
}

export default useDefaultTemplateBody;
