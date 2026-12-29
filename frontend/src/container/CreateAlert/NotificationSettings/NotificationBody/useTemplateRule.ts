import { useMemo } from 'react';
import type { TemplateRule } from 'api/notificationTemplates/types';
import { useCreateAlertState } from 'container/CreateAlert/context';
import { buildCreateAlertRulePayload } from 'container/CreateAlert/Footer/utils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { toPostableRuleDTO } from 'types/api/alerts/convert';

/** The rule as the form would save it, without its body, for the variables API. */
function useTemplateRule(): TemplateRule {
	const {
		alertType,
		alertState: basicAlertState,
		thresholdState,
		advancedOptions,
		evaluationWindow,
		notificationSettings,
	} = useCreateAlertState();
	const { currentQuery } = useQueryBuilder();

	return useMemo((): TemplateRule => {
		return toPostableRuleDTO(
			buildCreateAlertRulePayload({
				alertType,
				basicAlertState,
				thresholdState,
				advancedOptions,
				evaluationWindow,
				// The variables don't depend on the body; keeping it would refetch
				// them on every keystroke.
				notificationSettings: { ...notificationSettings, notificationBody: '' },
				query: currentQuery,
				isTemplateEnabled: true,
			}),
		);
	}, [
		alertType,
		basicAlertState,
		thresholdState,
		advancedOptions,
		evaluationWindow,
		notificationSettings,
		currentQuery,
	]);
}

export default useTemplateRule;
