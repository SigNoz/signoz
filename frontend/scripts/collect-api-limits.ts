const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'patch'];
const LIMIT_KEYWORDS = [
	'minimum',
	'maximum',
	'exclusiveMinimum',
	'exclusiveMaximum',
	'multipleOf',
	'minLength',
	'maxLength',
	'minItems',
	'maxItems',
	'minProperties',
	'maxProperties',
];
const COMPOSITION_KEYWORDS = ['allOf', 'anyOf', 'oneOf'];

interface Schema {
	$ref?: string;
	properties?: Record<string, Schema>;
	items?: Schema;
	additionalProperties?: Schema;
	allOf?: Schema[];
	anyOf?: Schema[];
	oneOf?: Schema[];
	[keyword: string]: unknown;
}

type Content = Record<string, { schema?: Schema }>;

interface Operation {
	operationId?: string;
	parameters?: { in?: string; name?: string; schema?: Schema }[];
	requestBody?: { content?: Content };
	responses?: Record<string, { content?: Content }>;
}

const toConstantName = (segments: string[]): string => {
	const pascalName = segments
		.join(' ')
		.split(/[^a-zA-Z0-9]+/)
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join('');
	return pascalName.charAt(0).toLowerCase() + pascalName.slice(1);
};

/** One `export const` line per limit in the spec, sorted by name. */
export const collectApiLimits = (spec: {
	components?: { schemas?: object };
	paths?: object;
}): string[] => {
	const limits = new Map<string, number>();

	// `$ref` targets are named schemas, so they are collected under their own name.
	const visit = (schema: Schema | undefined, segments: string[]): void => {
		if (typeof schema !== 'object' || schema === null || schema.$ref) {
			return;
		}
		LIMIT_KEYWORDS.forEach((keyword) => {
			const value = schema[keyword];
			if (typeof value !== 'number') {
				return;
			}
			const name = toConstantName([...segments, keyword]);
			if (limits.has(name)) {
				throw new Error(`Duplicate API limit constant: ${name}`);
			}
			limits.set(name, value);
		});
		Object.entries(schema.properties ?? {}).forEach(([key, property]) =>
			visit(property, [...segments, key]),
		);
		visit(schema.items, [...segments, 'item']);
		visit(schema.additionalProperties, [...segments, 'value']);
		COMPOSITION_KEYWORDS.forEach((keyword) =>
			(schema[keyword] as Schema[] | undefined)?.forEach((member, index) =>
				visit(member, [...segments, keyword, String(index)]),
			),
		);
	};

	const schemas = (spec.components?.schemas ?? {}) as Record<string, Schema>;
	Object.entries(schemas).forEach(([name, schema]) => visit(schema, [name]));

	const paths = (spec.paths ?? {}) as Record<
		string,
		Record<string, Operation | undefined>
	>;
	Object.values(paths).forEach((pathItem) =>
		HTTP_METHODS.forEach((method) => {
			const operation = pathItem[method];
			if (!operation?.operationId) {
				return;
			}
			const { operationId, parameters, requestBody, responses } = operation;

			parameters?.forEach((parameter) =>
				visit(parameter.schema, [
					operationId,
					String(parameter.in),
					String(parameter.name),
				]),
			);
			Object.values(requestBody?.content ?? {}).forEach((media) =>
				visit(media.schema, [operationId, 'body']),
			);
			Object.entries(responses ?? {}).forEach(([status, response]) =>
				Object.values(response.content ?? {}).forEach((media) =>
					visit(media.schema, [operationId, status]),
				),
			);
		}),
	);

	return [...limits]
		.sort(([left], [right]) => left.localeCompare(right))
		.map(([name, value]) => `export const ${name} = ${value};`);
};
