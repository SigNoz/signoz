import type { RuletypesPostableRuleDTO } from 'api/generated/services/sigNoz.schemas';

/*
 * The template editor APIs as agreed in the notification templates contract.
 * None are served yet: replace this module with the generated client once the
 * OpenAPI spec carries them.
 */

export type TemplateRule = RuletypesPostableRuleDTO;

export interface ApiEnvelope<T> {
	status: 'success';
	data: T;
}

export interface TemplateVariable {
	/** Without the leading `$`, e.g. `labels.service.name`. */
	name: string;
	/** string, int, bool, time or map. */
	type: string;
	description: string;
	/** alert, rule, log, labels, annotations or notification. */
	group: string;
}

/** The unsaved rule itself; without a query, only its alert type is needed. */
export type TemplateVariablesRequest = Partial<TemplateRule> &
	Pick<TemplateRule, 'alertType'>;

export interface TemplateVariables {
	titleVariables: TemplateVariable[];
	bodyVariables: TemplateVariable[];
}

export interface TemplateFunctionArg {
	name: string;
	type: string;
	variadic?: boolean;
}

export interface TemplateFunction {
	name: string;
	/** string, regex, list, time or url. */
	group: string;
	args: TemplateFunctionArg[];
	returns: string;
	description: string;
	example: string;
}
