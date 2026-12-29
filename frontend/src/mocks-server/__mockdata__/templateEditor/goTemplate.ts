import type { Scope } from './sampleScope';

export const MISSING = '<unknown/missing>';
/** Internal to the renderer; the API reports issues without a position. */
export interface TemplateDiagnostic {
	severity: 'error' | 'warning';
	message: string;
	line: number;
	column: number;
}

const ACTION = /\{\{-?\s*([\s\S]*?)\s*-?\}\}/g;
const BARE_VARIABLE = /\$([a-zA-Z_][\w]*(?:\.[\w]+)*)/g;

export interface Position {
	line: number;
	column: number;
}

export const positionAt = (text: string, offset: number): Position => {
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

export function tokenize(template: string): Token[] {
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

export function renderTokens(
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

export const UNCLOSED_ACTION = /\{\{(?![\s\S]*?\}\})/;
