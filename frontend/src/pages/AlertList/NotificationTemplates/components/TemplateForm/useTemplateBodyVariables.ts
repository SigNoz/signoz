import { useMemo } from 'react';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import type {
	TemplateFunction,
	TemplateVariable,
} from 'api/notificationTemplates/types';
import { useTemplateFunctions } from 'api/notificationTemplates/useTemplateFunctions';
import { useTemplateVariables } from 'api/notificationTemplates/useTemplateVariables';

interface UseTemplateBodyVariablesReturn {
	variables: TemplateVariable[];
	functions: TemplateFunction[];
}

const NO_VARIABLES: TemplateVariable[] = [];
const NO_FUNCTIONS: TemplateFunction[] = [];

/**
 * A template has no rule, so it asks for the signal's variables alone: no
 * label keys, only `$labels` itself.
 */
export function useTemplateBodyVariables(
	alertType: RuletypesAlertTypeDTO,
): UseTemplateBodyVariablesReturn {
	const request = useMemo(() => ({ alertType }), [alertType]);
	const { data: variables } = useTemplateVariables(request);
	const { data: functions } = useTemplateFunctions();

	return {
		variables: variables?.data.bodyVariables ?? NO_VARIABLES,
		functions: functions?.data ?? NO_FUNCTIONS,
	};
}
