import type {
	RuletypesNotificationSettingsDTO,
	RuletypesPostableRuleDTO,
} from 'api/generated/services/sigNoz.schemas';

/*
 * The template editor APIs as agreed in the notification templates contract.
 * None are served yet: replace this module with the generated client once the
 * OpenAPI spec carries them.
 */

/** The rule fields from pulse-pod#638, until main's generated client has them. */
export interface TemplateNotificationSettings extends RuletypesNotificationSettingsDTO {
	useTemplates?: boolean;
	notificationBody?: string;
	includeSamples?: boolean;
}

export interface TemplateRule extends Omit<
	RuletypesPostableRuleDTO,
	'notificationSettings'
> {
	notificationSettings: TemplateNotificationSettings;
}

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

export type NotificationStatus = 'firing' | 'resolved';

export interface TemplatePreviewRequest {
	rule: TemplateRule;
	options: { status: NotificationStatus };
}

export interface PreviewAction {
	label: string;
	url: string;
}

export interface PreviewBody {
	/** HTML rendered for the channel; sanitise before inserting. */
	content: string;
	/** True when the series didn't cross a threshold and its values are made up. */
	simulated: boolean;
	actions: PreviewAction[];
}

export interface PreviewMessage {
	title: string;
	simulated: boolean;
	/** Empty for channels that show only the title, e.g. PagerDuty. */
	bodies: PreviewBody[];
}

export interface PreviewChannel {
	name: string;
	type: string;
	messages: PreviewMessage[];
}

export type PreviewIssueField = 'title' | 'body';

/** Carries no position: the editor finds `variable` in the text. */
export interface PreviewIssue {
	code: string;
	field: PreviewIssueField;
	message: string;
	variable?: string;
	channel?: string;
}

export interface TemplatePreview {
	channels: PreviewChannel[];
	errors: PreviewIssue[];
	warnings: PreviewIssue[];
}
