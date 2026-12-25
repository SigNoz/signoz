import { createScanner } from 'jsonc-parser';

import { SCAN_ERRORS, Token } from './scanner';

export interface JsonProblem {
	from: number;
	to: number;
	message: string;
	severity: 'error' | 'warning';
}

interface NodeBase {
	from: number;
	to: number;
	parent?: JsonNode;
}

export interface JsonPropertyNode extends NodeBase {
	type: 'property';
	key: JsonScalarNode;
	colon?: number;
	value?: JsonNode;
}

export interface JsonObjectNode extends NodeBase {
	type: 'object';
	properties: JsonPropertyNode[];
}

export interface JsonArrayNode extends NodeBase {
	type: 'array';
	items: JsonNode[];
}

export interface JsonScalarNode extends NodeBase {
	type: 'string' | 'number' | 'boolean' | 'null';
	value: unknown;
}

export type JsonNode =
	| JsonPropertyNode
	| JsonObjectNode
	| JsonArrayNode
	| JsonScalarNode;

export interface JsonDocument {
	root?: JsonNode;
	problems: JsonProblem[];
}

/**
 * Parses JSON past its errors, so a half-typed document still has a tree. Messages
 * and positions follow vscode-json-languageservice.
 */
export function parseJsonDocument(text: string): JsonDocument {
	const scanner = createScanner(text, false);
	const problems: JsonProblem[] = [];
	let lastProblemFrom = -1;

	const tokenEnd = (): number =>
		scanner.getTokenOffset() + scanner.getTokenLength();

	function report(
		message: string,
		from: number,
		to: number,
		severity: JsonProblem['severity'] = 'error',
	): void {
		if (problems.length === 0 || from !== lastProblemFrom) {
			problems.push({ from, to, message, severity });
			lastProblemFrom = from;
		}
	}

	function reportToken(message: string): void {
		let from = scanner.getTokenOffset();
		let to = tokenEnd();
		if (from === to && from > 0) {
			from -= 1;
			while (from > 0 && /\s/.test(text.charAt(from))) {
				from -= 1;
			}
			to = from + 1;
		}
		report(message, from, to);
	}

	function next(): number {
		for (;;) {
			const token = scanner.scan();
			const scanError = SCAN_ERRORS[scanner.getTokenError()];
			if (scanError) {
				reportToken(scanError);
			}
			switch (token) {
				case Token.LineComment:
				case Token.BlockComment:
					report(
						'Comments are not permitted in JSON.',
						scanner.getTokenOffset(),
						tokenEnd(),
					);
					break;
				case Token.Whitespace:
				case Token.LineBreak:
					break;
				default:
					return token;
			}
		}
	}

	function skipTo(...tokens: number[]): void {
		let token = scanner.getToken();
		while (token !== Token.EOF && !tokens.includes(token)) {
			token = next();
		}
	}

	function parseScalar(parent?: JsonNode): JsonScalarNode | undefined {
		const from = scanner.getTokenOffset();
		const to = tokenEnd();
		let node: JsonScalarNode;
		switch (scanner.getToken()) {
			case Token.String:
				node = {
					type: 'string',
					value: scanner.getTokenValue(),
					from,
					to,
					parent,
				};
				break;
			case Token.Number:
				node = {
					type: 'number',
					value: Number(scanner.getTokenValue()),
					from,
					to,
					parent,
				};
				break;
			case Token.True:
			case Token.False:
				node = {
					type: 'boolean',
					value: scanner.getToken() === Token.True,
					from,
					to,
					parent,
				};
				break;
			case Token.Null:
				node = { type: 'null', value: null, from, to, parent };
				break;
			default:
				return undefined;
		}
		next();
		return node;
	}

	function parseArray(parent?: JsonNode): JsonArrayNode {
		const node: JsonArrayNode = {
			type: 'array',
			items: [],
			from: scanner.getTokenOffset(),
			to: tokenEnd(),
			parent,
		};
		next();
		parseSequence(Token.CloseBracket, 'Value expected', () => {
			const item = parseValue(node);
			if (item) {
				node.items.push(item);
			}
			return item !== undefined;
		});
		closeSequence(node, Token.CloseBracket, 'Expected comma or closing bracket');
		return node;
	}

	function parseObject(parent?: JsonNode): JsonObjectNode {
		const node: JsonObjectNode = {
			type: 'object',
			properties: [],
			from: scanner.getTokenOffset(),
			to: tokenEnd(),
			parent,
		};
		const seen = new Map<unknown, JsonPropertyNode>();
		next();
		parseSequence(Token.CloseBrace, 'Property expected', () => {
			const property = parseProperty(node, seen);
			if (property) {
				node.properties.push(property);
			}
			return property !== undefined;
		});
		closeSequence(node, Token.CloseBrace, 'Expected comma or closing brace');
		return node;
	}

	/** Reads the comma between two items. False when it was the last token before `close`. */
	function parseComma(
		close: number,
		expected: string,
		needsComma: boolean,
	): boolean {
		if (scanner.getToken() !== Token.Comma) {
			if (needsComma) {
				reportToken('Expected comma');
			}
			return true;
		}
		if (!needsComma) {
			reportToken(expected);
		}
		const comma = scanner.getTokenOffset();
		next();
		if (scanner.getToken() !== close) {
			return true;
		}
		if (needsComma) {
			report('Trailing comma', comma, comma + 1);
		}
		return false;
	}

	function parseSequence(
		close: number,
		expected: string,
		parseItem: () => boolean,
	): void {
		let needsComma = false;
		while (scanner.getToken() !== close && scanner.getToken() !== Token.EOF) {
			if (!parseComma(close, expected, needsComma)) {
				return;
			}
			if (!parseItem()) {
				reportToken(expected);
				skipTo(close, Token.Comma);
			}
			needsComma = true;
		}
	}

	function closeSequence(
		node: JsonArrayNode | JsonObjectNode,
		close: number,
		message: string,
	): void {
		node.to = tokenEnd();
		if (scanner.getToken() === close) {
			next();
		} else {
			reportToken(message);
		}
	}

	function parseKey(): JsonScalarNode | undefined {
		if (scanner.getToken() === Token.String) {
			return parseScalar();
		}
		if (scanner.getToken() !== Token.Unknown) {
			return undefined;
		}
		reportToken('Property keys must be doublequoted');
		const key: JsonScalarNode = {
			type: 'string',
			value: scanner.getTokenValue(),
			from: scanner.getTokenOffset(),
			to: tokenEnd(),
		};
		next();
		return key;
	}

	function parseProperty(
		parent: JsonObjectNode,
		seen: Map<unknown, JsonPropertyNode>,
	): JsonPropertyNode | undefined {
		const key = parseKey();
		if (!key) {
			return undefined;
		}
		const node: JsonPropertyNode = {
			type: 'property',
			key,
			from: key.from,
			to: key.to,
			parent,
		};
		key.parent = node;

		const duplicate = seen.get(key.value);
		if (duplicate) {
			for (const { from, to } of [key, duplicate.key]) {
				report('Duplicate object key', from, to, 'warning');
			}
		}
		seen.set(key.value, node);

		if (scanner.getToken() === Token.Colon) {
			node.colon = scanner.getTokenOffset();
			next();
		} else {
			reportToken('Colon expected');
			const startsNextLine =
				scanner.getToken() === Token.String &&
				text.slice(key.to, scanner.getTokenOffset()).includes('\n');
			if (startsNextLine) {
				return node;
			}
		}

		node.value = parseValue(node);
		if (node.value) {
			node.to = node.value.to;
		} else {
			node.to = tokenEnd();
			reportToken('Value expected');
			skipTo(Token.CloseBrace, Token.Comma);
		}
		return node;
	}

	function parseValue(parent?: JsonNode): JsonNode | undefined {
		switch (scanner.getToken()) {
			case Token.OpenBracket:
				return parseArray(parent);
			case Token.OpenBrace:
				return parseObject(parent);
			default:
				return parseScalar(parent);
		}
	}

	if (next() === Token.EOF) {
		return { problems };
	}
	const root = parseValue();
	if (!root) {
		reportToken('Expected a JSON object, array or literal.');
	} else if (scanner.getToken() !== Token.EOF) {
		reportToken('End of file expected.');
	}
	return { root, problems };
}

/** The innermost node that holds `offset`, its right edge included. */
export function nodeAtOffset(
	root: JsonNode | undefined,
	offset: number,
): JsonNode | undefined {
	if (!root || offset < root.from || offset > root.to) {
		return undefined;
	}
	const children = childrenOf(root);
	for (const child of children) {
		if (child.from > offset) {
			break;
		}
		const found = nodeAtOffset(child, offset);
		if (found) {
			return found;
		}
	}
	return root;
}

function childrenOf(node: JsonNode): JsonNode[] {
	switch (node.type) {
		case 'object':
			return node.properties;
		case 'array':
			return node.items;
		case 'property':
			return node.value ? [node.key, node.value] : [node.key];
		default:
			return [];
	}
}
