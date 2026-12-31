import { useMemo } from 'react';
import type { TemplateRule } from 'api/notificationTemplates/types';
import { useCreateAlertState } from 'container/CreateAlert/context';
import { buildCreateAlertRulePayload } from 'container/CreateAlert/Footer/utils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import useDebounce from 'hooks/useDebounce';
import { toPostableRuleDTO } from 'types/api/alerts/convert';

const BODY_DEBOUNCE_MS = 400;

interface UseTemplateRuleReturn {
	/** The unsaved rule without its body: what the variables depend on. */
	rule: TemplateRule;
	/** The unsaved rule carrying the debounced body, for preview. */
	ruleWithBody: TemplateRule;
	/** The body `ruleWithBody` carries; diagnostics point into this text. */
	debouncedBody: string;
}

/** The rule as the form would save it, for the template editor APIs. */
function useTemplateRule(body: string): UseTemplateRuleReturn {
	const {
		alertType,
		alertState: basicAlertState,
		thresholdState,
		advancedOptions,
		evaluationWindow,
		notificationSettings,
	} = useCreateAlertState();
	const { currentQuery } = useQueryBuilder();
	const debouncedBody = useDebounce(body, BODY_DEBOUNCE_MS);

	const rule = useMemo((): TemplateRule => {
		return toPostableRuleDTO(
			buildCreateAlertRulePayload({
				alertType,
				basicAlertState,
				thresholdState,
				advancedOptions,
				evaluationWindow,
				// The body travels in ruleWithBody; leaving it here too would
				// refetch the variables on every keystroke.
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

	const ruleWithBody = useMemo(
		(): TemplateRule => ({
			...rule,
			notificationSettings: {
				...rule.notificationSettings,
				notificationBody: debouncedBody,
			},
		}),
		[rule, debouncedBody],
	);

	return { rule, ruleWithBody, debouncedBody };
}

export default useTemplateRule;
