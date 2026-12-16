import { ALERT_TEMPLATE_VARIABLES } from './components/NotificationTemplateEditor/constants';
import type {
	NotificationStatus,
	PreviewChannel,
	PreviewIssue,
	PreviewMessage,
	PreviewNotificationTemplate200,
	TemplatePreviewRequest,
} from './types';

/*
 * Stand-in for the preview API that doesn't exist yet: a small imitation of
 * the Go engine, enough of `if`, `range`, variables and pipes to make the
 * preview react to edits, not a spec of the engine.
 */

const SAMPLE_LABELS: Record<string, string>[] = [
	{
		'service.name': 'checkout',
		'k8s.namespace.name': 'prod',
		'k8s.pod.name': 'checkout-7d9f8-x2k4p',
	},
	{
		'service.name': 'payments',
		'k8s.namespace.name': 'prod',
		'k8s.pod.name': 'payments-5c6b4-q8z1m',
	},
];

type Scope = Record<string, string | boolean | Record<string, string>>;

function sampleScope(
	labels: Record<string, string>,
	status: NotificationStatus,
	ruleName: string,
	index: number,
): Scope {
	const firing = status === 'firing';
	return {
		labels,
		'alert.value': ['2.41', '3.08', '2.17'][index] ?? '2.5',
		'alert.status': status,
		'alert.starts_at': '2026-12-01T14:02:00Z',
		'alert.ends_at': firing ? '' : '2026-12-01T14:19:00Z',
		'alert.is_firing': firing,
		'alert.is_resolved': !firing,
		'alert.is_recovering': false,
		'alert.is_missing_data': false,
		'alert.is_test': false,
		'rule.name': ruleName || 'Untitled alert',
		'rule.severity': 'critical',
		'rule.threshold.value': '2',
		'rule.threshold.op': 'above',
		'rule.threshold.recovery_value': '1.5',
		'rule.type': 'traces',
		'rule.url': 'https://signoz.example.com/alerts/edit?ruleId=42',
		'log.url': 'https://signoz.example.com/logs/logs-explorer?compositeQuery=…',
		'trace.url': 'https://signoz.example.com/traces-explorer?compositeQuery=…',
		'exception.url': '',
	};
}

const MISSING = '<unknown/missing>';
/** Internal to the renderer; the API reports issues without a position. */
interface TemplateDiagnostic {
	severity: 'error' | 'warning';
	message: string;
	line: number;
	column: number;
}

const ACTION = /\{\{-?\s*([\s\S]*?)\s*-?\}\}/g;
const BARE_VARIABLE = /\$([a-zA-Z_][\w]*(?:\.[\w]+)*)/g;

interface Position {
	line: number;
	column: number;
}

const positionAt = (text: string, offset: number): Position => {
	const before = text.slice(0, offset).split('\n');
	return { line: before.length, column: before[before.length - 1].length + 1 };
};

interface RenderContext {
	scope: Scope;
	locals: Record<string, string>;
	unknown: Map<string, Position>;
	known: Set<string>;
}

function lookup(
	path: string,
	ctx: RenderContext,
	at: Position,
): string | boolean {
	if (path in ctx.locals) {
		return ctx.locals[path];
	}
	if (path.startsWith('labels.')) {
		const labels = ctx.scope.labels as Record<string, string>;
		const key = path.slice('labels.'.length);
		if (key in labels) {
			return labels[key];
		}
	} else if (path in ctx.scope) {
		return ctx.scope[path] as string | boolean;
	}
	if (!ctx.known.has(path) && !ctx.unknown.has(path)) {
		ctx.unknown.set(path, at);
	}
	return MISSING;
}

const applyPipe = (value: string, fn: string): string => {
	const [name] = fn.trim().split(/\s+/);
	switch (name) {
		case 'toUpper':
			return value.toUpperCase();
		case 'toLower':
			return value.toLowerCase();
		case 'title':
			return value.replace(/\b\w/g, (c) => c.toUpperCase());
		case 'date':
			return 'Dec 1, 14:02 UTC';
		case 'since':
		case 'humanizeDuration':
			return '17m 4s';
		default:
			return value.trim();
	}
};

function evaluate(
	expression: string,
	ctx: RenderContext,
	at: Position,
): string | boolean {
	const [head, ...pipes] = expression.split('|');
	const variable = head.trim().match(/^\$([\w.]*)$/);
	if (!variable) {
		return head.trim().replace(/^"|"$/g, '');
	}
	const value = lookup(variable[1], ctx, at);
	if (typeof value === 'boolean') {
		return value;
	}
	return pipes.reduce(applyPipe, value);
}

const truthy = (value: string | boolean): boolean =>
	value === true ||
	(typeof value === 'string' && value !== '' && value !== MISSING);

interface Token {
	kind: 'text' | 'action';
	value: string;
	offset: number;
}

function tokenize(template: string): Token[] {
	const tokens: Token[] = [];
	let last = 0;
	ACTION.lastIndex = 0;
	let match = ACTION.exec(template);
	while (match) {
		if (match.index > last) {
			tokens.push({
				kind: 'text',
				value: template.slice(last, match.index),
				offset: last,
			});
		}
		tokens.push({ kind: 'action', value: match[1], offset: match.index });
		last = match.index + match[0].length;
		match = ACTION.exec(template);
	}
	if (last < template.length) {
		tokens.push({ kind: 'text', value: template.slice(last), offset: last });
	}
	return tokens;
}

interface Block {
	start: number;
	end: number;
}

/** Index of the matching `end`, and of each `else` at the same depth. */
function findBlock(
	tokens: Token[],
	from: number,
): { elses: number[]; end: number } {
	const elses: number[] = [];
	let depth = 0;
	for (let i = from + 1; i < tokens.length; i += 1) {
		if (tokens[i].kind === 'action') {
			const word = tokens[i].value.split(/\s+/)[0];
			if (['if', 'range', 'with'].includes(word)) {
				depth += 1;
			} else if (word === 'end') {
				if (depth === 0) {
					return { elses, end: i };
				}
				depth -= 1;
			} else if (word === 'else' && depth === 0) {
				elses.push(i);
			}
		}
	}
	return { elses, end: -1 };
}

interface OpenBlock {
	/** Index of the opening action. */
	at: number;
	elses: number[];
	end: number;
}

function renderRange(
	template: string,
	tokens: Token[],
	{ at, elses, end }: OpenBlock,
	declaration: string[],
	ctx: RenderContext,
	diagnostics: TemplateDiagnostic[],
): string {
	const [keyVar, valueVar] = declaration
		.join(' ')
		.split(':=')[0]
		.split(',')
		.map((v) => v.trim().replace(/^\$/, ''));
	const labels = ctx.scope.labels as Record<string, string>;
	return Object.entries(labels)
		.map(([key, value]) =>
			renderTokens(
				template,
				tokens,
				{ start: at + 1, end: elses[0] ?? end },
				{
					...ctx,
					locals: { ...ctx.locals, [keyVar]: key, [valueVar ?? '']: value },
				},
				diagnostics,
			),
		)
		.join('');
}

function branchCondition(action: string): string {
	const words = action.split(/\s+/);
	if (words[0] !== 'else') {
		return words.slice(1).join(' ');
	}
	return words.slice(words[1] === 'if' ? 2 : 1).join(' ');
}

function renderBranch(
	template: string,
	tokens: Token[],
	{ at, elses, end }: OpenBlock,
	ctx: RenderContext,
	diagnostics: TemplateDiagnostic[],
): string {
	const branches = [at, ...elses];
	const taken = branches.findIndex((branchStart) => {
		const condition = branchCondition(tokens[branchStart].value);
		return (
			condition === '' ||
			truthy(
				evaluate(condition, ctx, positionAt(template, tokens[branchStart].offset)),
			)
		);
	});
	if (taken === -1) {
		return '';
	}
	return renderTokens(
		template,
		tokens,
		{ start: branches[taken] + 1, end: branches[taken + 1] ?? end },
		ctx,
		diagnostics,
	);
}

function renderTokens(
	template: string,
	tokens: Token[],
	{ start, end }: Block,
	ctx: RenderContext,
	diagnostics: TemplateDiagnostic[],
): string {
	let out = '';
	let i = start;
	while (i < end) {
		const token = tokens[i];
		const at = positionAt(template, token.offset);
		if (token.kind === 'text') {
			out += token.value.replace(
				BARE_VARIABLE,
				(_m, path: string, offset: number) => {
					const value = lookup(
						path,
						ctx,
						positionAt(template, token.offset + offset),
					);
					return String(value);
				},
			);
			i += 1;
			continue;
		}
		const [word, ...rest] = token.value.split(/\s+/);
		if (word === 'if' || word === 'range' || word === 'with') {
			const { elses, end: blockEnd } = findBlock(tokens, i);
			if (blockEnd === -1) {
				diagnostics.push({
					severity: 'error',
					message: `"${word}" has no matching {{ end }}.`,
					...at,
				});
				return out;
			}
			const block: OpenBlock = { at: i, elses, end: blockEnd };
			out +=
				word === 'range'
					? renderRange(template, tokens, block, rest, ctx, diagnostics)
					: renderBranch(template, tokens, block, ctx, diagnostics);
			i = blockEnd + 1;
			continue;
		}
		if (word === 'end' || word === 'else') {
			diagnostics.push({
				severity: 'error',
				message: `Unexpected {{ ${word} }}.`,
				...at,
			});
			i += 1;
			continue;
		}
		out += String(evaluate(token.value, ctx, at));
		i += 1;
	}
	return out;
}

const UNCLOSED_ACTION = /\{\{(?![\s\S]*?\}\})/;

const escapeHtml = (text: string): string =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

const inlineHtml = (text: string): string =>
	escapeHtml(text)
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/`(.+?)`/g, '<code>$1</code>')
		.replace(/\[(.+?)\]\((.*?)\)/g, '<a href="$2">$1</a>');

const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|[\s|:-]+\|\s*$/;

const cells = (row: string): string[] =>
	row
		.trim()
		.replace(/^\||\|$/g, '')
		.split('|')
		.map((cell) => cell.trim());

function tableHtml(rows: string[]): string {
	const [head, ...rest] = rows.filter((row) => !TABLE_RULE.test(row));
	const th = cells(head ?? '')
		.map((cell) => `<th>${inlineHtml(cell)}</th>`)
		.join('');
	const body = rest
		.map(
			(row) =>
				`<tr>${cells(row)
					.map((cell) => `<td>${inlineHtml(cell)}</td>`)
					.join('')}</tr>`,
		)
		.join('');
	return `<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
}

const LIST_ITEM = /^\s*[-*] /;

/** Enough markdown for the fixtures: paragraphs, lists, tables, bold, code, links. */
function markdownToHtml(markdown: string): string {
	return markdown
		.split(/\n{2,}/)
		.map((block) => block.split('\n').filter((line) => line.trim() !== ''))
		.filter((lines) => lines.length > 0)
		.map((lines) => {
			if (lines.every((line) => TABLE_ROW.test(line))) {
				return tableHtml(lines);
			}
			if (lines.every((line) => LIST_ITEM.test(line))) {
				const items = lines
					.map((line) => `<li>${inlineHtml(line.replace(LIST_ITEM, ''))}</li>`)
					.join('');
				return `<ul>${items}</ul>`;
			}
			return `<p>${lines.map(inlineHtml).join('<br>')}</p>`;
		})
		.join('');
}

const PREVIEW_CHANNELS = [
	{ name: 'Slack', type: 'slack' },
	{ name: 'MS Teams', type: 'msteams' },
	{ name: 'Email', type: 'email' },
	{ name: 'PagerDuty', type: 'pagerduty' },
];

const TITLE_ONLY_CHANNELS: Record<string, string> = {
	pagerduty: 'PagerDuty shows only the title',
};

const TABLE_FALLBACK: Record<string, string> = {
	slack: 'Slack shows tables as a code block',
	msteams: 'MS Teams shows tables as plain text',
};

const KNOWN_VARIABLES = new Set(
	ALERT_TEMPLATE_VARIABLES.map(({ name }) => name),
);

const SAMPLE_RULE_NAME = 'High latency on checkout';

function renderMessages(
	{ title, body, status }: TemplatePreviewRequest,
	diagnostics: TemplateDiagnostic[],
	unknown: Map<string, Position>,
): PreviewMessage[] {
	const titleTokens = tokenize(title);
	const bodyTokens = tokenize(body);

	return SAMPLE_LABELS.map((labels, index) => {
		const ctx: RenderContext = {
			scope: sampleScope(labels, status, SAMPLE_RULE_NAME, index),
			locals: {},
			unknown,
			known: KNOWN_VARIABLES,
		};
		const issues = index === 0 ? diagnostics : [];
		const renderedTitle = renderTokens(
			title,
			titleTokens,
			{ start: 0, end: titleTokens.length },
			ctx,
			issues,
		);
		const markdown = renderTokens(
			body,
			bodyTokens,
			{ start: 0, end: bodyTokens.length },
			ctx,
			issues,
		);
		return {
			title: renderedTitle.trim() || SAMPLE_RULE_NAME,
			bodies: [{ content: markdownToHtml(markdown) }],
		};
	});
}

function channelWarnings(body: string): PreviewIssue[] {
	const hasTable = body.split('\n').some((line) => TABLE_ROW.test(line));
	return PREVIEW_CHANNELS.flatMap(({ name, type }): PreviewIssue[] => {
		if (TITLE_ONLY_CHANNELS[type]) {
			return [
				{
					code: 'body_not_supported',
					channel: name,
					message: TITLE_ONLY_CHANNELS[type],
				},
			];
		}
		if (hasTable && TABLE_FALLBACK[type]) {
			return [
				{
					code: 'unsupported_markdown',
					channel: name,
					message: TABLE_FALLBACK[type],
				},
			];
		}
		return [];
	});
}

export function previewMockNotificationTemplate(
	request: TemplatePreviewRequest,
): Promise<PreviewNotificationTemplate200> {
	const diagnostics: TemplateDiagnostic[] = [];
	[request.title, request.body].forEach((text) => {
		const unclosed = UNCLOSED_ACTION.exec(text);
		if (unclosed) {
			diagnostics.push({
				severity: 'error',
				message: 'A {{ is never closed with }}',
				...positionAt(text, unclosed.index),
			});
		}
	});

	const unknown = new Map<string, Position>();
	const messages = renderMessages(request, diagnostics, unknown);

	const channels: PreviewChannel[] = PREVIEW_CHANNELS.map(({ name, type }) => ({
		name,
		type,
		messages: TITLE_ONLY_CHANNELS[type]
			? messages.map((message) => ({ ...message, bodies: [] }))
			: messages,
	}));

	const errors: PreviewIssue[] = diagnostics
		.filter(({ severity }) => severity === 'error')
		.map(({ message }) => ({ code: 'invalid_template', message }));

	const warnings: PreviewIssue[] = [
		...[...unknown.keys()].map((path): PreviewIssue => ({
			code: 'missing_variable',
			variable: `$${path}`,
			message: `Missing on every alert; shown as ${MISSING}`,
		})),
		...channelWarnings(request.body),
	];

	return Promise.resolve({
		status: 'success',
		data: { channels, errors, warnings },
	});
}
