import transactionGroupSchema from 'schemas/generated/transactionGroups.schema.json';

import { parseJsonDocument } from '../json/jsonDocument';
import { type JsonSchema, validateSchema } from '../json/jsonSchema';
import { suggestFromSchema } from '../json/jsonSchemaCompletions';

const SCHEMA: JsonSchema = {
	items: { $ref: '#/definitions/Grant' },
	definitions: {
		Grant: {
			type: 'object',
			required: ['relation', 'selectors'],
			additionalProperties: false,
			properties: {
				relation: { type: 'string', enum: ['read', 'list'] },
				selectors: { type: 'array', items: { type: 'string' } },
			},
		},
	},
};

function check(text: string): string[] {
	const { root, problems } = parseJsonDocument(text);
	return [...(root ? validateSchema(root, SCHEMA) : []), ...problems].map(
		({ from, to, message }) => `${text.slice(from, to)} > ${message}`,
	);
}

/** Suggestions where `|` marks the cursor, as `label > text after inserting`. */
function suggest(marked: string): string[] {
	const offset = marked.indexOf('|');
	const text = marked.replace('|', '');
	const result = suggestFromSchema(text, offset, SCHEMA);
	return (result?.options ?? []).map(
		({ displayLabel, template }) =>
			`${displayLabel} > ${text.slice(0, result?.from)}${template}${text.slice(result?.to)}`,
	);
}

describe('JSON syntax errors', () => {
	it.each([
		['[1,]', ', > Trailing comma'],
		['[1 2]', '2 > Expected comma'],
		['[1', '1 > Expected comma or closing bracket'],
		['{"a":1', '1 > Expected comma or closing brace'],
		['{"a" 1}', '1 > Colon expected'],
		['{"a":}', '} > Value expected'],
		['{a:1}', 'a > Property keys must be doublequoted'],
		['[] x', 'x > End of file expected.'],
		['["a]', '"a] > Unexpected end of string.'],
		['[/* c */]', '/* c */ > Comments are not permitted in JSON.'],
	])('reports %s', (text, expected) => {
		expect(check(text)).toContain(expected);
	});

	it('warns on both copies of a duplicate key', () => {
		expect(parseJsonDocument('{"a":1,"a":2}').problems).toStrictEqual([
			{ from: 7, to: 10, message: 'Duplicate object key', severity: 'warning' },
			{ from: 1, to: 4, message: 'Duplicate object key', severity: 'warning' },
		]);
	});
});

describe('JSON schema errors', () => {
	it('accepts a valid document', () => {
		expect(check('[{"relation":"read","selectors":["*"]}]')).toStrictEqual([]);
	});

	it('reports a missing property on the opening brace', () => {
		expect(check('[{"relation":"read"}]')).toStrictEqual([
			'{ > Missing property "selectors".',
		]);
	});

	it('reports a property the schema does not list', () => {
		expect(check('[{"relation":"read","selectors":[],"foo":1}]')).toStrictEqual([
			'"foo" > Property foo is not allowed.',
		]);
	});

	it('reports a value outside the enum', () => {
		expect(check('[{"relation":"approve","selectors":[]}]')).toStrictEqual([
			'"approve" > Value is not accepted. Valid values: "read", "list".',
		]);
	});

	it('reports a wrong type', () => {
		expect(check('[{"relation":"read","selectors":[1]}]')).toStrictEqual([
			'1 > Incorrect type. Expected "string".',
		]);
	});

	it('still checks the schema of a document with a syntax error', () => {
		expect(check('[{"relation":"approve","selectors":[]},]')).toStrictEqual([
			'"approve" > Value is not accepted. Valid values: "read", "list".',
			', > Trailing comma',
		]);
	});
});

describe('JSON schema suggestions', () => {
	it('offers the properties that are missing, with an empty value', () => {
		expect(suggest('[{"relation":"read",|}]')).toStrictEqual([
			'selectors > [{"relation":"read","selectors": [${}]}]',
		]);
	});

	it('adds a comma before a following property', () => {
		expect(suggest('[{"|"\n"selectors":[]}]')).toStrictEqual([
			'relation > [{"relation": ${},\n"selectors":[]}]',
		]);
	});

	it('replaces only the name of a property that has a value', () => {
		expect(suggest('[{"rel|":"read","selectors":[]}]')).toStrictEqual([
			'relation > [{"relation":"read","selectors":[]}]',
		]);
	});

	it('offers the enum values inside and outside quotes', () => {
		expect(suggest('[{"relation":|}]')).toStrictEqual([
			'"read" > [{"relation":"read"}]',
			'"list" > [{"relation":"list"}]',
		]);
		expect(suggest('[{"relation":"r|"}]')).toStrictEqual([
			'"read" > [{"relation":"read"}]',
			'"list" > [{"relation":"list"}]',
		]);
	});

	it('offers nothing after a finished value', () => {
		expect(suggest('[{"relation":"read" |}]')).toStrictEqual([
			'selectors > [{"relation":"read" "selectors": [${}]}]',
		]);
		expect(suggest('[{"selectors":["*"|]}]')).toStrictEqual([]);
	});
});

const SUPPORTED_KEYWORDS = [
	'$ref',
	'additionalProperties',
	'definitions',
	'enum',
	'items',
	'properties',
	'required',
	'title',
	'type',
];

function keywordsOf(schema: JsonSchema): string[] {
	const children = [
		...Object.values(schema.properties ?? {}),
		...Object.values(schema.definitions ?? {}),
		...(schema.items ? [schema.items] : []),
	];
	return [...Object.keys(schema), ...children.flatMap(keywordsOf)];
}

it('supports every keyword of the generated role schema', () => {
	expect(
		keywordsOf(transactionGroupSchema).filter(
			(keyword) => !SUPPORTED_KEYWORDS.includes(keyword),
		),
	).toStrictEqual([]);
});
