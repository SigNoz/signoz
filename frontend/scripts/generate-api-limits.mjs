#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const SPEC_PATH = new URL('../../docs/api/openapi.yml', import.meta.url);
const OUTPUT_PATH = new URL('../src/api/generated/limits.ts', import.meta.url);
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

const spec = parse(readFileSync(SPEC_PATH, 'utf8'));
const limits = new Map();

function toPascalCase(value) {
	return String(value)
		.split(/[^a-zA-Z0-9]+/)
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join('');
}

function addLimit(segments, keyword, value) {
	const pascalName = [...segments, keyword].map(toPascalCase).join('');
	const name = pascalName[0].toLowerCase() + pascalName.slice(1);
	if (limits.has(name)) {
		throw new Error(`duplicate limit constant: ${name}`);
	}
	limits.set(name, value);
}

function collectLimits(schema, segments) {
	if (!schema || typeof schema !== 'object' || schema.$ref) {
		return;
	}

	for (const keyword of LIMIT_KEYWORDS) {
		if (typeof schema[keyword] === 'number') {
			addLimit(segments, keyword, schema[keyword]);
		}
	}

	for (const [property, propertySchema] of Object.entries(
		schema.properties ?? {},
	)) {
		collectLimits(propertySchema, [...segments, property]);
	}
	collectLimits(schema.items, [...segments, 'item']);
	collectLimits(schema.additionalProperties, [...segments, 'value']);
	for (const keyword of COMPOSITION_KEYWORDS) {
		(schema[keyword] ?? []).forEach((member, index) => {
			collectLimits(member, [...segments, keyword, index]);
		});
	}
}

for (const [schemaName, schema] of Object.entries(
	spec.components?.schemas ?? {},
)) {
	collectLimits(schema, [schemaName]);
}

for (const pathItem of Object.values(spec.paths ?? {})) {
	for (const method of HTTP_METHODS) {
		const operation = pathItem[method];
		if (!operation?.operationId) {
			continue;
		}

		for (const parameter of operation.parameters ?? []) {
			collectLimits(parameter.schema, [
				operation.operationId,
				parameter.in,
				parameter.name,
			]);
		}
		for (const mediaType of Object.values(operation.requestBody?.content ?? {})) {
			collectLimits(mediaType.schema, [operation.operationId, 'body']);
		}
		for (const [status, response] of Object.entries(operation.responses ?? {})) {
			for (const mediaType of Object.values(response.content ?? {})) {
				collectLimits(mediaType.schema, [operation.operationId, status]);
			}
		}
	}
}

const header = [
	'/**',
	' * ! Do not edit manually',
	' * * The file has been auto-generated from the OpenAPI spec for SigNoz',
	" * * regenerate with 'pnpm generate:api'",
	' */',
].join('\n');

const constants = [...limits.entries()]
	.sort(([left], [right]) => left.localeCompare(right))
	.map(([name, value]) => `export const ${name} = ${value};`);

writeFileSync(OUTPUT_PATH, `${header}\n${constants.join('\n')}\n`);
