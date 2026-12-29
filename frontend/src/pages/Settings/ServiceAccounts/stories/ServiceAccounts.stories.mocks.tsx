/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';
import {
	APIKeyCreatePermission,
	APIKeyListPermission,
	buildAPIKeyDeletePermission,
	buildAPIKeyUpdatePermission,
	buildSAAttachPermission,
	buildSADeletePermission,
	buildSADetachPermission,
	buildSAReadPermission,
	buildSAUpdatePermission,
	SACreatePermission,
	SAListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/service-account.permissions';
import { handleInternalServerError } from 'mocks-server/utils';
import { rest } from 'msw';

import { grantsAll } from '@/storybook/access/access';
import { choiceControl, countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import type { MockResolver } from '@/storybook/msw/types';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	ACTIVE_ACCOUNT_MAX,
	createdServiceAccountKeyResponse,
	createdServiceAccountResponse,
	DELETED_ACCOUNT_MAX,
	KEY_MAX,
	SAVE_OUTCOMES,
	type SaveOutcome,
	serviceAccountDetailResponse,
	serviceAccountKeysResponse,
	serviceAccountSaveError,
	serviceAccountsPage,
} from './__story_mockdata__/serviceAccounts';

import {
	MUTATION_OUTCOMES,
	type MutationOutcome,
	mutationResolver,
} from '../../stories/__story_mockdata__/mutationOutcome';
import {
	CUSTOM_ROLE_MAX,
	rolesListResponse,
} from '../../stories/__story_mockdata__/roles';

const LIST = 'Service accounts · list';
const KEYS = 'Service accounts · keys';
const DRAWER = 'Service accounts · drawer';

/** Accounts are indexed by their id suffix; the ones past the active count come back deleted. */
export const isDeletedAccount = (id: string, accounts: number): boolean =>
	Number.parseInt(id.split('-').pop() ?? '0', 10) >= accounts;

const rejectSave: MockResolver = (_req, res, ctx) =>
	res(ctx.status(500), ctx.json(serviceAccountSaveError()));

export const accountsLoadError = rest.get(
	'http://localhost/api/v1/service_accounts',
	handleInternalServerError,
);

export const queryRejected = rest.get(
	'http://localhost/api/v1/service_accounts',
	(_req, res, ctx) =>
		res(
			ctx.status(400),
			ctx.json({
				status: 'error',
				error: {
					code: 'service_account_list_filter_invalid',
					type: 'invalid_input',
					message: 'invalid filter query: unknown key "owner"',
					url: '',
					errors: [],
					suggestions: [],
				},
			}),
		),
);

export const keysLoadingForever = rest.get(
	'http://localhost/api/v1/service_accounts/:id/keys',
	(_req, res, ctx) => res(ctx.delay('infinite')),
);

export const accountLoadingForever = rest.get(
	'http://localhost/api/v1/service_accounts/:id',
	(_req, res, ctx) => res(ctx.delay('infinite')),
);

export const serviceAccountsMocks = defineStoryMocks({
	controls: {
		accounts: countControl('Active accounts', {
			group: LIST,
			description:
				'The table paginates past 20. Search, the status filter and paging are answered the way the API does, one page at a time.',
			value: 5,
			max: ACTIVE_ACCOUNT_MAX,
		}),
		deleted: countControl('Deleted accounts', {
			group: LIST,
			value: 1,
			max: DELETED_ACCOUNT_MAX,
		}),
		roles: countControl('Assignable custom roles', {
			group: LIST,
			description:
				'Custom roles the drawer offers on top of the three managed ones.',
			value: 3,
			max: CUSTOM_ROLE_MAX,
		}),
		keys: countControl('API keys per account', {
			group: KEYS,
			description:
				'Keys listed on the drawer’s Keys tab, which paginates past 15. The first three are the never-expiring, the expired and the never-used one.',
			value: 4,
			max: KEY_MAX,
		}),
		saveOutcome: choiceControl<SaveOutcome>('Saving the account', {
			group: DRAWER,
			description:
				'Whether the rename behind Save Changes succeeds or comes back a failure the drawer offers to retry.',
			options: SAVE_OUTCOMES,
			value: 'succeeds',
		}),
		accountCreate: choiceControl<MutationOutcome>('Creating an account', {
			group: LIST,
			description:
				'How the POST behind "Create Service Account" answers. `success` raises the created toast, `loading` leaves the button spinning, `error` opens the error modal.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		accountDelete: choiceControl<MutationOutcome>('Deleting an account', {
			group: DRAWER,
			description:
				'How the DELETE behind the confirmation answers. `success` raises the deleted toast, `loading` leaves the button spinning, `error` opens the error modal.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		keyUpdate: choiceControl<MutationOutcome>('Updating a key', {
			group: KEYS,
			description:
				'How the PUT behind the key dialog’s Save Changes answers. `success` raises the updated toast, `loading` leaves the button spinning, `error` opens the error modal.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
		keyRevoke: choiceControl<MutationOutcome>('Revoking a key', {
			group: KEYS,
			description:
				'How the DELETE behind a key’s revoke confirmation answers. `success` raises the revoked toast, `loading` leaves the button spinning, `error` opens the error modal.',
			options: MUTATION_OUTCOMES,
			value: 'success',
		}),
	},
	handlers: (values, response) => [
		rest.get(
			'http://localhost/api/v1/service_accounts',
			response.json((req) =>
				serviceAccountsPage(values.accounts, values.deleted, req.url.searchParams),
			),
		),

		rest.post(
			'http://localhost/api/v1/service_accounts',
			mutationResolver(values.accountCreate, createdServiceAccountResponse()),
		),

		rest.get(
			'http://localhost/api/v1/service_accounts/:id/keys',
			response.json((req) =>
				serviceAccountKeysResponse(String(req.params.id), values.keys),
			),
		),

		rest.post(
			'http://localhost/api/v1/service_accounts/:id/keys',
			response.json(() => createdServiceAccountKeyResponse()),
		),

		rest.put(
			'http://localhost/api/v1/service_accounts/:id/keys/:fid',
			mutationResolver(values.keyUpdate),
		),

		rest.delete(
			'http://localhost/api/v1/service_accounts/:id/keys/:fid',
			mutationResolver(values.keyRevoke),
		),

		rest.get(
			'http://localhost/api/v1/service_accounts/:id',
			response.json((req) => {
				const id = String(req.params.id);

				return serviceAccountDetailResponse(
					id,
					isDeletedAccount(id, values.accounts),
				);
			}),
		),

		rest.put(
			'http://localhost/api/v1/service_accounts/:id',
			values.saveOutcome === 'fails'
				? rejectSave
				: response.json(() => ({ status: 'success', data: null })),
		),

		rest.delete(
			'http://localhost/api/v1/service_accounts/:id',
			mutationResolver(values.accountDelete),
		),

		rest.post(
			'http://localhost/api/v1/service_account_roles',
			response.json(() => ({
				status: 'success',
				data: { id: 'service-account-role-new' },
			})),
		),

		rest.delete(
			'http://localhost/api/v1/service_account_roles/:id',
			response.json(() => ({ status: 'success', data: null })),
		),

		rest.get(
			'http://localhost/api/v1/roles',
			response.json(() => rolesListResponse(values.roles)),
		),
	],
	config: () => ({ route: ROUTES.SERVICE_ACCOUNTS_SETTINGS }),
});

export type ServiceAccountsArgs = PageStoryArgs<typeof serviceAccountsMocks>;

export const canListAccounts = (args: ServiceAccountsArgs): boolean =>
	grantsAll(args, SAListPermission);

export const canCreateAccount = (args: ServiceAccountsArgs): boolean =>
	grantsAll(args, SACreatePermission);

export const canReadAccount = (
	args: ServiceAccountsArgs,
	id: string,
): boolean => grantsAll(args, buildSAReadPermission(id));

export const canRenameAccount = (
	args: ServiceAccountsArgs,
	id: string,
): boolean => grantsAll(args, buildSAUpdatePermission(id));

/** Save Changes needs read as well as update. */
export const canSaveAccount = (
	args: ServiceAccountsArgs,
	id: string,
): boolean =>
	grantsAll(args, buildSAReadPermission(id), buildSAUpdatePermission(id));

export const canDeleteAccount = (
	args: ServiceAccountsArgs,
	id: string,
): boolean => grantsAll(args, buildSADeletePermission(id));

export const canListKeys = (args: ServiceAccountsArgs): boolean =>
	grantsAll(args, APIKeyListPermission);

/** A new key needs create on keys and attach on the account it hangs off. */
export const canAddKey = (args: ServiceAccountsArgs, id: string): boolean =>
	grantsAll(args, APIKeyCreatePermission, buildSAAttachPermission(id));

export const canUpdateKey = (
	args: ServiceAccountsArgs,
	keyId: string,
): boolean => grantsAll(args, buildAPIKeyUpdatePermission(keyId));

/** Revoking needs delete on the key and detach on the account. */
export const canRevokeKey = (
	args: ServiceAccountsArgs,
	id: string,
	keyId: string,
): boolean =>
	grantsAll(
		args,
		buildAPIKeyDeletePermission(keyId),
		buildSADetachPermission(id),
	);

/** The active list has a row to hover once the list and its check have answered. */
export const listsActiveAccounts = (args: ServiceAccountsArgs): boolean =>
	args.dataState === 'loaded' &&
	args.authzState === 'loaded' &&
	args.accounts > 0 &&
	canListAccounts(args);

/** The Keys tab and its key dialogs render for an account that is still active. */
export const opensKeysTab = (args: ServiceAccountsArgs, id: string): boolean =>
	args.dataState === 'loaded' &&
	args.authzState === 'loaded' &&
	!isDeletedAccount(id, args.accounts) &&
	canReadAccount(args, id) &&
	canListKeys(args);
