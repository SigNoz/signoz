import type { AuthtypesTransactionDTO } from 'api/generated/services/sigNoz.schemas';
import {
	IsAdminPermission,
	IsAnonymousPermission,
	IsEditorPermission,
	IsViewerPermission,
} from 'lib/authz/hooks/useAuthZ/legacy';
import permissionsType from 'lib/authz/hooks/useAuthZ/permissions.type';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import {
	formatPermission,
	gettableTransactionToPermission,
	permissionToTransactionDto,
} from 'lib/authz/hooks/useAuthZ/utils';
import { ROLES, USER_ROLES } from 'types/roles';

import type { ResponseState } from '../runtime/responseState';

/**
 * `relation:kind` for every verb the backend allows on a resource, from the
 * generated permission catalogue, so a resource added there shows up here
 * without anyone touching this file. Selector-scoped checks (`role:some-id`)
 * match the entry for their kind.
 */
export const permissionCatalogue = (): string[] => {
	const entries = new Set<string>();

	for (const [relation, types] of Object.entries(
		permissionsType.data.relations,
	)) {
		for (const resource of permissionsType.data.resources) {
			const appliesToResource = (types as readonly string[]).includes(
				resource.type,
			);

			const allowsVerb = (resource.allowedVerbs as readonly string[]).includes(
				relation,
			);

			if (appliesToResource && allowsVerb) {
				entries.add(`${relation}:${resource.kind}`);
			}
		}
	}

	return [...entries].sort();
};

const CATALOGUE = permissionCatalogue();

const TELEMETRY_READS = CATALOGUE.filter((permission) =>
	permissionsType.data.resources.some(
		(resource) =>
			resource.type === 'telemetryresource' &&
			resource.kind !== 'audit-logs' &&
			permission === `read:${resource.kind}`,
	),
);

/**
 * `user.role` is itself an authz check in the real app (`AppProvider` derives it
 * from these), so a caller that wants a role grants the matching permission
 * rather than setting the role directly.
 */
export const LEGACY_ROLE_PERMISSIONS = {
	[USER_ROLES.ADMIN]: formatPermission(IsAdminPermission),
	[USER_ROLES.EDITOR]: formatPermission(IsEditorPermission),
	[USER_ROLES.VIEWER]: formatPermission(IsViewerPermission),
	[USER_ROLES.ANONYMOUS]: formatPermission(IsAnonymousPermission),
};

export const ACCESS_PRESETS = [
	'admin',
	'editor',
	'viewer',
	'anonymous',
	'grant-all',
	'deny-all',
	'custom',
	'dev-tools',
] as const;

export type AccessPreset = (typeof ACCESS_PRESETS)[number];

/**
 * The legacy roles only differ in authz for the resources the backend already
 * covers: an admin manages roles, service accounts and API keys, while editor
 * and viewer are telemetry readers and differ through `user.role` alone. On the
 * alerting resources they follow the backend's managed roles: an editor manages
 * rules and downtimes, links channels and reads routing policies; a viewer lists
 * and reads them all. Both list and read the connected cloud integration
 * accounts, which only an admin connects, edits or disconnects, list and read
 * the LLM pricing rules, which only an admin edits or deletes, and list the
 * workspace's deployment hosts, which only an admin updates. The presets go
 * away with the roles; the permission list does not.
 */
const ADMIN_PERMISSIONS = [
	LEGACY_ROLE_PERMISSIONS[USER_ROLES.ADMIN],
	// Without the `assignee` wildcard, which would hand out every legacy role at
	// once. That is what `grant-all` is for.
	...CATALOGUE.filter((permission) => permission !== 'assignee:role'),
];

const VIEWER_ALERTING_READS = [
	'list:rule',
	'read:rule',
	'list:route-policy',
	'read:route-policy',
	'list:planned-maintenance',
	'read:planned-maintenance',
	'list:notification-channel',
	'read:notification-channel',
];

const EDITOR_ALERTING = [
	...['rule', 'planned-maintenance'].flatMap((resource) =>
		['list', 'read', 'create', 'update', 'delete', 'attach', 'detach'].map(
			(verb) => `${verb}:${resource}`,
		),
	),
	'list:notification-channel',
	'read:notification-channel',
	'attach:notification-channel',
	'detach:notification-channel',
	'list:route-policy',
	'read:route-policy',
];

const CLOUD_INTEGRATION_READS = [
	'list:cloud-integration',
	'read:cloud-integration',
];

const LLM_PRICING_RULE_READS = [
	'list:llm-pricing-rule',
	'read:llm-pricing-rule',
];

const PRESET_PERMISSIONS: Record<AccessPreset, readonly string[]> = {
	admin: ADMIN_PERMISSIONS,
	editor: [
		LEGACY_ROLE_PERMISSIONS[USER_ROLES.EDITOR],
		...TELEMETRY_READS,
		...EDITOR_ALERTING,
		...CLOUD_INTEGRATION_READS,
		...LLM_PRICING_RULE_READS,
		'list:deployment-host',
	],
	viewer: [
		LEGACY_ROLE_PERMISSIONS[USER_ROLES.VIEWER],
		...TELEMETRY_READS,
		...VIEWER_ALERTING_READS,
		...CLOUD_INTEGRATION_READS,
		...LLM_PRICING_RULE_READS,
		'list:deployment-host',
	],
	anonymous: [LEGACY_ROLE_PERMISSIONS[USER_ROLES.ANONYMOUS]],
	'grant-all': [...Object.values(LEGACY_ROLE_PERMISSIONS), ...CATALOGUE],
	'deny-all': [],
	custom: [],
	'dev-tools': ADMIN_PERMISSIONS,
};

/** Every permission a caller can grant on top of a preset. */
export const PERMISSION_OPTIONS = [
	...Object.values(LEGACY_ROLE_PERMISSIONS),
	...CATALOGUE,
];

export interface AccessGrant {
	permissions: ReadonlySet<string>;
	/** Answers one `authz/check` transaction the way the backend would. */
	allows(transaction: AuthtypesTransactionDTO): boolean;
	/**
	 * The legacy role the granted `assignee:role:signoz-*` permissions derive,
	 * the way `AppProvider` derives it. No legacy role granted lands on
	 * `ANONYMOUS`.
	 */
	legacyRole: ROLES;
}

const deriveLegacyRole = (granted: ReadonlySet<string>): ROLES => {
	const role = Object.entries(LEGACY_ROLE_PERMISSIONS).find(([, permission]) =>
		granted.has(permission),
	);

	return (role?.[0] ?? USER_ROLES.ANONYMOUS) as ROLES;
};

/**
 * The permission set a preset plus its extra grants resolve to, less what is
 * revoked on top, and the two questions the app asks of it. `custom` and
 * `deny-all` start from nothing, so there the extra grants are the whole set.
 * Revoking is what reaches "everything but this one", which is the shape of a
 * page's per-permission stories: listing a whole preset back out by hand drifts
 * from it the moment the catalogue grows.
 */
export const accessFor = (
	preset: AccessPreset,
	extraPermissions: readonly string[] = [],
	revokedPermissions: readonly string[] = [],
): AccessGrant => {
	const permissions = new Set([
		...PRESET_PERMISSIONS[preset],
		...extraPermissions,
	]);

	revokedPermissions.forEach((permission) => permissions.delete(permission));

	return {
		permissions,
		allows: (transaction): boolean =>
			permissions.has(
				formatPermission(gettableTransactionToPermission(transaction)),
			) ||
			permissions.has(
				`${transaction.relation}:${transaction.object.resource.kind}`,
			),
		legacyRole: deriveLegacyRole(permissions),
	};
};

export interface AccessArgs {
	access: AccessPreset;
	permissions: readonly string[];
	revoked: readonly string[];
	authzState: ResponseState;
}

/** Whether `authz/check`, answered from a story's access controls, passes every one of `checks`. */
export const grantsAll = (
	args: AccessArgs,
	...checks: BrandedPermission[]
): boolean => {
	const grant = accessFor(args.access, args.permissions, args.revoked);

	return (
		args.authzState === 'loaded' &&
		checks.every((check) => grant.allows(permissionToTransactionDto(check)))
	);
};
