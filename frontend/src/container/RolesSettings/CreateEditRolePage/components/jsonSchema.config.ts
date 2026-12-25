import type { CodeEditorSnippet, JsonSchema } from 'components/CodeEditor';
import permissionsType from 'lib/authz/hooks/useAuthZ/permissions.type';
import transactionGroupSchema from 'schemas/generated/transactionGroups.schema.json';

export const TRANSACTION_GROUP_SCHEMA: JsonSchema = transactionGroupSchema;

type BasePermissionTypeDataResourcesType =
	(typeof permissionsType.data)['resources'][number];

function createGrantAllPermissionSnippet(
	kind: BasePermissionTypeDataResourcesType['kind'],
	allowedVerbs: BasePermissionTypeDataResourcesType['allowedVerbs'],
	type: BasePermissionTypeDataResourcesType['type'],
): CodeEditorSnippet {
	return {
		label: `${kind}:all`,
		insertText: allowedVerbs
			.map(
				(verb) => `{
  "objectGroup": {
    "resource": { "kind": "${kind}", "type": "${type}" },
    "selectors": ["*"]
  },
  "relation": "${verb}"
}`,
			)
			.join(',\n'),
		documentation: `Grant all permissions (${allowedVerbs.join(', ')}) on ${kind}`,
	};
}

function createGrantPermissionToVerbAndKind(
	kind: BasePermissionTypeDataResourcesType['kind'],
	verb: string,
	type: BasePermissionTypeDataResourcesType['type'],
): CodeEditorSnippet {
	return {
		label: `${kind}:${verb}`,
		insertText: `{
  "objectGroup": {
    "resource": { "kind": "${kind}", "type": "${type}" },
    "selectors": ["*"]
  },
  "relation": "${verb}"
}`,
		documentation: `${verb} permission on ${kind}`,
	};
}

function createGrantPermissionAsReadonly(
	resources: (typeof permissionsType.data)['resources'],
): CodeEditorSnippet {
	return {
		label: 'readonly',
		insertText: resources
			.filter((r) => {
				const verbs: readonly string[] = r.allowedVerbs;
				return verbs.includes('read') || verbs.includes('list');
			})
			.flatMap((r) => {
				const verbs = r.allowedVerbs.filter((v) => v === 'read' || v === 'list');
				return verbs.map(
					(verb) => `{
  "objectGroup": {
    "resource": { "kind": "${r.kind}", "type": "${r.type}" },
    "selectors": ["*"]
  },
  "relation": "${verb}"
}`,
				);
			})
			.join(',\n'),
		documentation: 'Read-only access to all resources (read + list)',
	};
}

function buildResourceSnippets(): CodeEditorSnippet[] {
	const { resources } = permissionsType.data;
	const snippets: CodeEditorSnippet[] = [];

	for (const resource of resources) {
		const { kind, type, allowedVerbs } = resource;

		// If only one verb is supported, no point on add grant all
		// that will only add one permission at time, just leave the verb snippet
		// and it will look cleaner
		if (allowedVerbs.length > 1) {
			snippets.push(createGrantAllPermissionSnippet(kind, allowedVerbs, type));
		}

		for (const verb of allowedVerbs) {
			snippets.push(createGrantPermissionToVerbAndKind(kind, verb, type));
		}
	}

	snippets.push(createGrantPermissionAsReadonly(resources));

	return snippets;
}

export const PERMISSION_SNIPPETS = buildResourceSnippets();

/** Snippets are whole array items, so they fit only between the items of the root array. */
export function shouldProvideCompletions(textBeforeCursor: string): boolean {
	const trimmed = textBeforeCursor.trim();
	const endsAtArrayPosition = trimmed.endsWith('[') || trimmed.endsWith(',');

	if (!endsAtArrayPosition) {
		return false;
	}

	let braceDepth = 0;
	for (const char of textBeforeCursor) {
		if (char === '{') {
			braceDepth++;
		} else if (char === '}') {
			braceDepth--;
		}
	}

	return braceDepth === 0;
}
