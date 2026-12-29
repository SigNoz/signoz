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

export enum TemplateVariableType {
	string = 'string',
	int = 'int',
	bool = 'bool',
	time = 'time',
	map = 'map',
}

export enum TemplateVariableGroup {
	alert = 'alert',
	rule = 'rule',
	log = 'log',
	trace = 'trace',
	exception = 'exception',
	labels = 'labels',
	annotations = 'annotations',
	notification = 'notification',
}

export interface TemplateVariable {
	/** Without the leading `$`, e.g. `labels.service.name`. */
	name: string;
	type: TemplateVariableType;
	description: string;
	group: TemplateVariableGroup;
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

export enum TemplateFunctionGroup {
	string = 'string',
	regex = 'regex',
	list = 'list',
	time = 'time',
	url = 'url',
}

export interface TemplateFunction {
	name: string;
	group: TemplateFunctionGroup;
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

export enum PreviewIssueCode {
	invalidTemplate = 'invalid_template',
	missingVariable = 'missing_variable',
	linkUnavailable = 'link_unavailable',
	bodyNotSupported = 'body_not_supported',
	unsupportedMarkdown = 'unsupported_markdown',
}

/** Carries no position: the editor finds `variable` in the text. */
export interface PreviewIssue {
	code: PreviewIssueCode;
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
