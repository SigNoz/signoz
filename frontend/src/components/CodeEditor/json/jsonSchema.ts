import type { JsonNode, JsonObjectNode, JsonProblem } from './jsonDocument';

/** The JSON Schema keywords the editor understands. Any other one is ignored. */
export interface JsonSchema {
	$ref?: string;
	title?: string;
	type?: string;
	enum?: unknown[];
	required?: string[];
	properties?: Record<string, JsonSchema>;
	additionalProperties?: boolean;
	items?: JsonSchema;
	definitions?: Record<string, JsonSchema>;
}

const DEFINITIONS = '#/definitions/';

export function resolveSchema(
	schema: JsonSchema | undefined,
	root: JsonSchema,
): JsonSchema | undefined {
	let current = schema;
	while (current?.$ref?.startsWith(DEFINITIONS)) {
		current = root.definitions?.[current.$ref.slice(DEFINITIONS.length)];
	}
	return current;
}

/** The schema that applies to `node`, found by walking down from the root. */
export function schemaOfNode(
	node: JsonNode,
	root: JsonSchema,
): JsonSchema | undefined {
	const { parent } = node;
	if (!parent) {
		return resolveSchema(root, root);
	}
	const parentSchema = schemaOfNode(parent, root);
	if (parent.type === 'array') {
		return resolveSchema(parentSchema?.items, root);
	}
	if (parent.type === 'property') {
		return resolveSchema(
			parentSchema?.properties?.[String(parent.key.value)],
			root,
		);
	}
	return parentSchema;
}

function hasType(node: JsonNode, type: string): boolean {
	return type === 'integer'
		? node.type === 'number' && Number.isInteger(node.value)
		: node.type === type;
}

function validateObject(
	node: JsonObjectNode,
	schema: JsonSchema,
	root: JsonSchema,
): JsonProblem[] {
	const problems: JsonProblem[] = [];
	const error = (
		{ from, to }: { from: number; to: number },
		message: string,
	): number => problems.push({ from, to, message, severity: 'error' });
	const values = new Map(
		node.properties.map((property) => [String(property.key.value), property]),
	);

	for (const name of schema.required ?? []) {
		if (!values.get(name)?.value) {
			error(
				node.parent?.type === 'property'
					? node.parent.key
					: { from: node.from, to: node.from + 1 },
				`Missing property "${name}".`,
			);
		}
	}

	for (const [name, propertySchema] of Object.entries(schema.properties ?? {})) {
		const value = values.get(name)?.value;
		problems.push(...(value ? validateSchema(value, propertySchema, root) : []));
	}

	if (schema.additionalProperties === false) {
		const unknown = [...values].filter(
			([name, { value }]) => value && !schema.properties?.[name],
		);
		for (const [name, { key }] of unknown) {
			error(key, `Property ${name} is not allowed.`);
		}
	}
	return problems;
}

/** Checks `node` against `schema`, with the messages of vscode-json-languageservice. */
export function validateSchema(
	node: JsonNode,
	unresolved: JsonSchema,
	root: JsonSchema = unresolved,
): JsonProblem[] {
	const schema = resolveSchema(unresolved, root);
	if (!schema) {
		return [];
	}
	const problems: JsonProblem[] = [];
	const { from, to } = node;

	if (schema.type && !hasType(node, schema.type)) {
		problems.push({
			from,
			to,
			message: `Incorrect type. Expected "${schema.type}".`,
			severity: 'error',
		});
	}
	if (
		schema.enum &&
		!('value' in node && schema.enum.includes(node.value as unknown))
	) {
		const values = schema.enum.map((value) => JSON.stringify(value)).join(', ');
		problems.push({
			from,
			to,
			message: `Value is not accepted. Valid values: ${values}.`,
			severity: 'error',
		});
	}
	if (node.type === 'object') {
		problems.push(...validateObject(node, schema, root));
	}
	if (node.type === 'array' && schema.items) {
		for (const item of node.items) {
			problems.push(...validateSchema(item, schema.items, root));
		}
	}
	return problems;
}
