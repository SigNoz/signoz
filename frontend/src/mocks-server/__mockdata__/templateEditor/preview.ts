import {
	type NotificationStatus,
	type PreviewChannel,
	type PreviewIssue,
	PreviewIssueCode,
	type PreviewMessage,
	type TemplatePreview,
} from 'api/notificationTemplates/types';

import {
	MISSING,
	type Position,
	positionAt,
	renderTokens,
	type TemplateDiagnostic,
	tokenize,
	UNCLOSED_ACTION,
} from './goTemplate';
import { markdownToHtml, TABLE_ROW } from './markdownHtml';
import {
	channelTypeFor,
	sampleLabels,
	type Scope,
	sampleScope,
} from './sampleScope';
import { templateVariablesFixture } from './variables';

/*
 * Stand-in for the preview API: a small imitation of the Go engine, enough of
 * `if`, `range`, variables and pipes to make the preview react to edits, not
 * a spec of the engine.
 */

const ACTION_BY_ALERT_TYPE: Record<string, { label: string; urlKey: string }> =
	{
		LOGS_BASED_ALERT: { label: 'View Related Logs', urlKey: 'log.url' },
		TRACES_BASED_ALERT: { label: 'View Related Traces', urlKey: 'trace.url' },
		AI_TRACES_BASED_ALERT: { label: 'View Related Traces', urlKey: 'trace.url' },
		EXCEPTIONS_BASED_ALERT: {
			label: 'View Related Exceptions',
			urlKey: 'exception.url',
		},
	};

const linkFrom = (scope: Scope, key: string): string => {
	const value = scope[key];
	return typeof value === 'string' ? value : '';
};

const LINK_SIGNAL: Record<string, string> = {
	'log.url': 'logs',
	'trace.url': 'traces',
	'exception.url': 'exceptions',
};

/** A link to another signal's data is unset on this alert, as the engine leaves it. */
const withoutOtherLinks = (scope: Scope, ownLink?: string): Scope =>
	Object.fromEntries(
		Object.entries(scope).filter(
			([key]) => !(key in LINK_SIGNAL) || key === ownLink,
		),
	);

const TITLE_ONLY_CHANNELS: Record<string, string> = {
	pagerduty: 'PagerDuty shows only the title',
	opsgenie: 'Opsgenie shows only the title',
};

const TABLE_FALLBACK: Record<string, string> = {
	slack: 'Slack shows tables as a code block',
	telegram: 'Telegram shows tables as plain text',
	msteams: 'MS Teams shows tables as plain text',
};

export interface PreviewFixtureOptions {
	body: string;
	ruleName: string;
	alertType: string;
	status: NotificationStatus;
	groupByKeys: string[];
	channelNames: string[];
	/** Series to render; one message each. */
	instances: number;
}

function renderMessages(
	options: PreviewFixtureOptions,
	diagnostics: TemplateDiagnostic[],
	unknown: Map<string, Position>,
): PreviewMessage[] {
	const { body, ruleName, alertType, status, groupByKeys, instances } = options;
	const known = new Set(
		templateVariablesFixture(groupByKeys, alertType).bodyVariables.map(
			({ name }) => name,
		),
	);
	const tokens = tokenize(body);
	const titleTokens = tokenize(ruleName);
	const action = ACTION_BY_ALERT_TYPE[alertType];

	return Array.from({ length: instances }, (_, index) => {
		const scope = withoutOtherLinks(
			sampleScope(sampleLabels(groupByKeys, index), status, ruleName, index),
			action?.urlKey,
		);
		const context = { scope, locals: {}, unknown, known };
		const markdown = renderTokens(
			body,
			tokens,
			{ start: 0, end: tokens.length },
			context,
			index === 0 ? diagnostics : [],
		);
		// The alert name is the title, rendered with the same variables.
		const title = renderTokens(
			ruleName,
			titleTokens,
			{ start: 0, end: titleTokens.length },
			{ ...context, unknown: new Map() },
			[],
		);
		// The first series crossed the threshold; the others are filled in so
		// every series shows, which the contract marks as `simulated`.
		const simulated = index > 0;
		return {
			title: title.trim() || 'Untitled alert',
			simulated,
			bodies: [
				{
					content: markdownToHtml(markdown),
					simulated,
					actions: action
						? [{ label: action.label, url: linkFrom(scope, action.urlKey) }]
						: [],
				},
			],
		};
	});
}

function channelWarnings(
	channels: PreviewChannel[],
	body: string,
): PreviewIssue[] {
	const hasTable = body.split('\n').some((line) => TABLE_ROW.test(line));
	return channels.flatMap(({ name, type }): PreviewIssue[] => {
		if (TITLE_ONLY_CHANNELS[type]) {
			return [
				{
					code: PreviewIssueCode.bodyNotSupported,
					field: 'body',
					channel: name,
					message: TITLE_ONLY_CHANNELS[type],
				},
			];
		}
		if (hasTable && TABLE_FALLBACK[type]) {
			return [
				{
					code: PreviewIssueCode.unsupportedMarkdown,
					field: 'body',
					channel: name,
					message: TABLE_FALLBACK[type],
				},
			];
		}
		return [];
	});
}

export function templatePreviewFixture(
	options: PreviewFixtureOptions,
): TemplatePreview {
	const { body, channelNames } = options;
	const diagnostics: TemplateDiagnostic[] = [];
	const unclosed = UNCLOSED_ACTION.exec(body);
	if (unclosed) {
		diagnostics.push({
			severity: 'error',
			message: 'A {{ is never closed with }}',
			...positionAt(body, unclosed.index),
		});
	}

	const unknown = new Map<string, Position>();
	const messages = renderMessages(options, diagnostics, unknown);

	const channels: PreviewChannel[] = channelNames.map((name) => {
		const type = channelTypeFor(name);
		return {
			name,
			type,
			messages: TITLE_ONLY_CHANNELS[type]
				? messages.map((message) => ({ ...message, bodies: [] }))
				: messages,
		};
	});

	const errors: PreviewIssue[] = diagnostics
		.filter(({ severity }) => severity === 'error')
		.map(({ message }) => ({
			code: PreviewIssueCode.invalidTemplate,
			field: 'body',
			message,
		}));

	const warnings: PreviewIssue[] = [
		...[...unknown.keys()].map((path): PreviewIssue =>
			LINK_SIGNAL[path]
				? {
						code: PreviewIssueCode.linkUnavailable,
						field: 'body',
						variable: `$${path}`,
						message: `This alert has no ${LINK_SIGNAL[path]} link; the link will be empty`,
					}
				: {
						code: PreviewIssueCode.missingVariable,
						field: 'body',
						variable: `$${path}`,
						message: `Missing on every alert; shown as ${MISSING}`,
					},
		),
		...channelWarnings(channels, body),
	];

	return { channels, errors, warnings };
}
