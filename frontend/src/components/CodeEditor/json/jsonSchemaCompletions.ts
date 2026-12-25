import { createScanner } from 'jsonc-parser';

import { type JsonNode, nodeAtOffset, parseJsonDocument } from './jsonDocument';
import { type JsonSchema, resolveSchema, schemaOfNode } from './jsonSchema';
import { Token } from './scanner';

export interface JsonSuggestion {
	/** Matched against the text being replaced, so it carries the quotes. */
	label: string;
	displayLabel: string;
	/** CodeMirror snippet template: `${}` is where the cursor lands. */
	template: string;
	kind: 'property' | 'value';
	/** The template leaves the cursor on a value that has suggestions of its own. */
	suggestsValue: boolean;
}

export interface JsonSuggestions {
	from: number;
	to: number;
	options: JsonSuggestion[];
}

const NO_COMMA_BEFORE: number[] = [
	Token.Comma,
	Token.CloseBrace,
	Token.CloseBracket,
	Token.EOF,
];

function commaAfter(text: string, offset: number): string {
	const scanner = createScanner(text, true);
	scanner.setPosition(offset);
	return NO_COMMA_BEFORE.includes(scanner.scan()) ? '' : ',';
}

const isScalar = (node: JsonNode | undefined): boolean =>
	node?.type === 'string' ||
	node?.type === 'number' ||
	node?.type === 'boolean' ||
	node?.type === 'null';

const CURSOR = '${}';

function emptyValueTemplate(schema: JsonSchema | undefined): string {
	if (schema?.enum) {
		return CURSOR;
	}
	switch (schema?.type) {
		case 'string':
			return `"${CURSOR}"`;
		case 'object':
			return `{${CURSOR}}`;
		case 'array':
			return `[${CURSOR}]`;
		default:
			return CURSOR;
	}
}

function valueSuggestions(
	schema: JsonSchema | undefined,
	comma: string,
): JsonSuggestion[] {
	if (schema?.enum) {
		return schema.enum.map((value) => {
			const label = JSON.stringify(value);
			return {
				label,
				displayLabel: label,
				template: `${label}${comma}`,
				kind: 'value',
				suggestsValue: false,
			};
		});
	}
	const type = schema?.type ?? (schema?.items && 'array');
	if (type === 'object' || type === 'array') {
		const label = type === 'object' ? '{}' : '[]';
		return [
			{
				label,
				displayLabel: label,
				template: `${emptyValueTemplate({ type })}${comma}`,
				kind: 'value',
				suggestsValue: false,
			},
		];
	}
	return [];
}

type JsonPropertyNode = Extract<JsonNode, { type: 'property' }>;

/** The text a suggestion replaces: the whole scalar at the cursor, or the word before it. */
function replacedRange(
	text: string,
	offset: number,
	node: JsonNode | undefined,
): { from: number; to: number } {
	if (node && isScalar(node)) {
		return { from: node.from, to: node.to };
	}
	const word = /[^\s{}[\]:,"]*$/.exec(text.slice(0, offset))?.[0] ?? '';
	const from = offset - word.length;
	return { from: text.charAt(from - 1) === '"' ? from - 1 : from, to: offset };
}

function propertySuggestions(
	object: JsonNode & { type: 'object' },
	key: JsonPropertyNode | undefined,
	root: JsonSchema,
	comma: string,
): JsonSuggestion[] {
	const present = new Set(
		object.properties
			.filter((property) => property !== key)
			.map((property) => property.key.value),
	);
	return Object.entries(schemaOfNode(object, root)?.properties ?? {})
		.filter(([name]) => !present.has(name))
		.map(([name, unresolved]) => {
			const schema = resolveSchema(unresolved, root);
			const value = key?.value ? '' : `: ${emptyValueTemplate(schema)}${comma}`;
			return {
				label: `"${name}"`,
				displayLabel: name,
				template: `"${name}"${value}`,
				kind: 'property',
				suggestsValue: !key?.value && schema?.enum !== undefined,
			};
		});
}

/** Property names and values the schema allows at `offset`. */
export function suggestFromSchema(
	text: string,
	offset: number,
	root: JsonSchema,
): JsonSuggestions | null {
	const hit = nodeAtOffset(parseJsonDocument(text).root, offset);
	const isAfterClose =
		(hit?.type === 'object' || hit?.type === 'array') &&
		offset === hit.to &&
		/[\]}]/.test(text.charAt(offset - 1));
	const node = isAfterClose ? hit.parent : hit;
	const range = replacedRange(text, offset, node);
	const comma = commaAfter(text, range.to);

	const parent = node?.parent;
	const key =
		parent?.type === 'property' && parent.key === node ? parent : undefined;
	const object = key ? key.parent : node;
	if (object?.type === 'object') {
		return object.from === offset
			? null
			: { ...range, options: propertySuggestions(object, key, root, comma) };
	}

	const holder = isScalar(node) ? parent : node;
	if (holder?.type === 'property') {
		const isPastValue = holder.value && offset > holder.value.to;
		if (offset <= (holder.colon ?? 0) || isPastValue) {
			return null;
		}
		const properties = schemaOfNode(holder, root)?.properties;
		const schema = resolveSchema(properties?.[String(holder.key.value)], root);
		return { ...range, options: valueSuggestions(schema, comma) };
	}
	if (holder?.type === 'array') {
		const schema = resolveSchema(schemaOfNode(holder, root)?.items, root);
		return { ...range, options: valueSuggestions(schema, comma) };
	}
	return holder
		? null
		: { ...range, options: valueSuggestions(resolveSchema(root, root), comma) };
}
