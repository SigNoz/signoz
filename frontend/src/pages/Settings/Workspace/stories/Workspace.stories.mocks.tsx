/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import {
	DeploymentHostListPermission,
	DeploymentHostUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/deployment-host.permissions';
import { buildLicenseReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/license.permissions';
import { rest } from 'msw';
import type { TStatus } from 'types/api/settings/getRetention';
import { componentPermission } from 'utils/permission';

import { accessFor, grantsAll } from '@/storybook/access/access';
import { choiceControl, toggleControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import type { MockResolver } from '@/storybook/msw/types';
import {
	isCloudShell,
	shellFeatureActive,
	shellLicense,
} from '@/storybook/globals/appShellMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	disksResponse,
	hostsResponse,
	logsRetentionResponse,
	managedRoleForbiddenResponse,
	metricsRetentionResponse,
	RETENTION_ACCESS,
	RETENTION_STATUSES,
	tracesRetentionResponse,
	DOMAIN_UPDATES,
	HOSTS_STATES,
	WORKSPACE_URLS,
	type DomainUpdate,
	type HostsState,
	type RetentionAccess,
	type WorkspaceUrl,
} from './__story_mockdata__/workspace';

const RETENTION = 'Workspace · retention';
const DOMAIN = 'Workspace · domain';

export const workspaceMocks = defineStoryMocks({
	controls: {
		coldStorage: toggleControl('Cold storage', {
			group: RETENTION,
			description:
				'Whether the instance reports an s3 disk. Without one the "Move to S3" field is hidden on all three signals.',
			value: true,
		}),
		retentionStatus: choiceControl<TStatus>('Retention change', {
			group: RETENTION,
			description:
				'State of the last retention change. Anything other than the empty value adds the status row and, while pending, blocks the save button. Self-hosted only: cloud has no retention controls to report on, so nothing moves while License is `cloud`.',
			options: RETENTION_STATUSES,
			value: '',
		}),
		retentionAccess: choiceControl<RetentionAccess>('Retention access', {
			group: RETENTION,
			description:
				'How the retention and disks endpoints answer. They check for a managed role rather than a permission, so `forbidden` is the 403 a user holding none of admin, editor or viewer gets, and no Permissions value reaches it.',
			options: RETENTION_ACCESS,
			value: 'granted',
		}),
		workspaceUrl: choiceControl<WorkspaceUrl>('Workspace URL', {
			group: DOMAIN,
			description:
				'Whether a custom subdomain is set. Cloud only, and only with list on deployment-host: self-hosted has no domain card.',
			options: WORKSPACE_URLS,
			value: 'custom',
		}),
		hosts: choiceControl<HostsState>('Workspace hosts', {
			group: DOMAIN,
			description:
				'How the hosts request behind the domain card answers. `loading` never answers, so the card stays on its skeleton. Cloud only.',
			options: HOSTS_STATES,
			value: 'loaded',
		}),
		domainUpdate: choiceControl<DomainUpdate>('Domain update', {
			group: DOMAIN,
			description:
				'How the PUT behind "Apply Changes" answers. `success` raises the "Workspace URL updated" toast, `loading` never answers and leaves the button spinning, `error` shows the failure in the modal.',
			options: DOMAIN_UPDATES,
			value: 'success',
		}),
	},
	handlers: (values, response) => {
		const retentionGated = (resolver: MockResolver): MockResolver =>
			values.retentionAccess === 'forbidden'
				? (_req, res, ctx) =>
						res(ctx.status(403), ctx.json(managedRoleForbiddenResponse))
				: resolver;

		return [
			// One path, two signals: the type the page asks for is a query param.
			rest.get(
				'http://localhost/api/v1/settings/ttl',
				retentionGated(
					response.json((req) =>
						req.url.searchParams.get('type') === 'traces'
							? tracesRetentionResponse(values.retentionStatus, values.coldStorage)
							: metricsRetentionResponse(values.retentionStatus, values.coldStorage),
					),
				),
			),

			rest.get(
				'http://localhost/api/v2/settings/ttl',
				retentionGated(
					response.json(() =>
						logsRetentionResponse(values.retentionStatus, values.coldStorage),
					),
				),
			),

			rest.get(
				'http://localhost/api/v1/disks',
				retentionGated(response.json(() => disksResponse(values.coldStorage))),
			),

			// The domain card is the shell of the page rather than its data, so it keeps
			// answering while the retention endpoints hang or fail.
			rest.get('http://localhost/api/v2/zeus/hosts', (_req, res, ctx) =>
				values.hosts === 'loading'
					? res(ctx.delay('infinite'))
					: res(ctx.status(200), ctx.json(hostsResponse(values.workspaceUrl))),
			),

			rest.put('http://localhost/api/v2/zeus/hosts', (_req, res, ctx) => {
				if (values.domainUpdate === 'loading') {
					return res(ctx.delay('infinite'));
				}

				return values.domainUpdate === 'error'
					? res(
							ctx.status(409),
							ctx.json({
								status: 'error',
								error: { code: 'already_exists', message: 'Subdomain is taken' },
							}),
						)
					: res(ctx.status(204));
			}),

			rest.post('http://localhost/api/v1/subscriptions', (_req, res, ctx) =>
				res(ctx.status(200), ctx.json({ data: { redirectURL: '' } })),
			),
		];
	},
	config: () => ({ route: ROUTES.SETTINGS }),
});

export type WorkspaceArgs = PageStoryArgs<typeof workspaceMocks>;

/** The domain card renders on cloud once `authz/check` grants list on deployment-host. */
export const showsDomainCard = (args: WorkspaceArgs): boolean =>
	isCloudShell(args) && grantsAll(args, DeploymentHostListPermission);

/** The card's menu and edit button wait for the hosts request; until then it is a skeleton. */
export const showsDomainActions = (args: WorkspaceArgs): boolean =>
	showsDomainCard(args) && args.hosts !== 'loading';

/** "Edit workspace link" is enabled only with update on deployment-host as well. */
export const canEditDomain = (args: WorkspaceArgs): boolean =>
	showsDomainActions(args) && grantsAll(args, DeploymentHostUpdatePermission);

/** Contact Support, which the edit modal offers after a 409, needs the chat support flag. */
export const offersContactSupport = (args: WorkspaceArgs): boolean =>
	canEditDomain(args) && shellFeatureActive(args, FeatureKeys.CHAT_SUPPORT);

/** Only a plan without premium support is offered the modal over the chat widget. */
export const offersAddCard = (args: WorkspaceArgs): boolean =>
	offersContactSupport(args) &&
	!shellFeatureActive(args, FeatureKeys.PREMIUM_SUPPORT);

/** The key is fetched once `authz/check` has granted the read on the active license. */
export const showsLicenseKey = (args: WorkspaceArgs): boolean => {
	const license = shellLicense(args);

	return !!license && grantsAll(args, buildLicenseReadPermission(license.id));
};

/**
 * Save opens the confirm dialog only on self-hosted, for the legacy admin role,
 * once retention has loaded and no change is still pending.
 */
export const canSaveRetention = (args: WorkspaceArgs): boolean =>
	!isCloudShell(args) &&
	args.dataState === 'loaded' &&
	args.retentionAccess === 'granted' &&
	args.retentionStatus !== 'pending' &&
	componentPermission.set_retention_period.includes(
		accessFor(args.access, args.permissions, args.revoked).legacyRole,
	);

/** The period unit pickers are disabled on cloud, so only self-hosted opens one. */
export const canPickRetentionUnit = (args: WorkspaceArgs): boolean =>
	!isCloudShell(args) &&
	args.dataState === 'loaded' &&
	args.retentionAccess === 'granted';
