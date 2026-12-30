/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { rest } from 'msw';
import {
	CloudintegrationtypesGCPConnectionMethodDTO,
	type CloudintegrationtypesPostableAccountDTO,
	type CloudintegrationtypesUpdatableServiceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { accessFor } from '@/storybook/access/access';
import { choiceControl, countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { getToastText } from '@/storybook/play/toastText';
import type { MockResolver } from '@/storybook/msw/types';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	ACCOUNT_CAP,
	accountResponse,
	accountsResponse,
	CLOUD_PROVIDERS,
	CLOUD_SERVICE_CAP,
	type CloudProvider,
	GCP_CONNECTION_METHODS,
	MUTATION_STATES,
	type MutationState,
	NEW_ACCOUNT_CHECK_INS,
	type NewAccountCheckIn,
	createdAccountResponse,
	newAccountId,
	newAccountResponse,
	BUILT_IN_INTEGRATION_NOT_FOUND,
	credentialsResponse,
	seedServiceSignals,
	serviceResponse,
	servicesMetadataResponse,
	setServiceSignals,
} from './__story_mockdata__/cloudIntegration';

/**
 * Answered whatever the Data control says, because it is not the page's data:
 * the request goes out and its failure is discarded either way.
 */
const builtInIntegrationNotFound: MockResolver = (_req, res, ctx) =>
	res(ctx.status(404), ctx.json(BUILT_IN_INTEGRATION_NOT_FOUND));

const FAILED_REQUEST = {
	status: 'error',
	error: { code: 'internal', message: 'Request failed' },
};

/**
 * Answers a mutation by the control's state: never, with a failure, or with the
 * success body the caller builds.
 */
const mutationResolver =
	(state: MutationState, ok: MockResolver): MockResolver =>
	(req, res, ctx, ...rest) => {
		if (state === 'loading') {
			return res(ctx.delay('infinite'));
		}

		return state === 'error'
			? res(ctx.status(500), ctx.json(FAILED_REQUEST))
			: ok(req, res, ctx, ...rest);
	};

/**
 * The account the connect flow just created answers by the check-in control;
 * every other account is the page's data.
 */
const accountResolver =
	(
		provider: CloudProvider,
		checkIn: NewAccountCheckIn,
		existing: MockResolver,
	): MockResolver =>
	(req, res, ctx, ...rest) => {
		if (String(req.params.id) !== newAccountId(provider)) {
			return existing(req, res, ctx, ...rest);
		}

		return checkIn === 'error'
			? res(ctx.status(500), ctx.json(FAILED_REQUEST))
			: res(
					ctx.status(200),
					ctx.json(newAccountResponse(provider, checkIn === 'checked-in')),
				);
	};

const PROVIDER = 'Cloud integration · provider';
const MUTATIONS = 'Cloud integration · mutations';
const SERVICES = 'Cloud integration · services';

export const cloudIntegrationMocks = defineStoryMocks({
	controls: {
		provider: choiceControl<CloudProvider>('Provider', {
			group: PROVIDER,
			description:
				'The last segment of the pathname, so it decides which provider the page is for: its logo and copy, which setup flow Add New Account opens, and the account configuration the settings drawer edits.',
			options: CLOUD_PROVIDERS,
			value: 'aws',
		}),
		gcpConnectionMethod:
			choiceControl<CloudintegrationtypesGCPConnectionMethodDTO>(
				'GCP connection method',
				{
					group: PROVIDER,
					description:
						'How the connected GCP accounts were set up. `agent` makes the account settings drawer read-only and switches the Disconnect copy to the agent cleanup.',
					options: GCP_CONNECTION_METHODS,
					value: CloudintegrationtypesGCPConnectionMethodDTO.manual,
				},
			),
		accounts: countControl('Connected accounts', {
			group: PROVIDER,
			description:
				'At 0 the hero offers Integrate Now and the service list is read-only: the page falls back to the provider catalogue and the collection switches are disabled.',
			value: 1,
			max: ACCOUNT_CAP,
		}),
		services: countControl('Services', {
			group: SERVICES,
			description:
				'Services the provider answers with. GCP ships six, so anything past that shows the same list.',
			value: 8,
			max: CLOUD_SERVICE_CAP,
		}),
		enabledServices: countControl('Enabled', {
			group: SERVICES,
			description:
				'How many of them have a signal switched on, taken from the top of the list. At 0 the sidebar says so and every service sits under Not Enabled.',
			value: 3,
			max: CLOUD_SERVICE_CAP,
		}),
		accountCreate: choiceControl<MutationState>('Account connection', {
			group: MUTATIONS,
			description:
				'How the POST behind the connect flow answers. AWS and Azure raise "Failed to create account connection" on `error` and the "account connected" toast on `success`, GCP raises its toast after the agent check-in and shows `error` inline. `loading` never answers.',
			options: MUTATION_STATES,
			value: 'success',
		}),
		newAccountCheckIn: choiceControl<NewAccountCheckIn>('New account check-in', {
			group: MUTATIONS,
			description:
				'How the poll for the account the connect flow just created answers. `checked-in` connects it on the first poll and the drawer closes with the success toast, `pending` keeps the drawer waiting on the agent with the AWS, Azure or GCP agent setup command up, `error` fails the poll so the drawer reports it could not connect.',
			options: NEW_ACCOUNT_CHECK_INS,
			value: 'checked-in',
		}),
		accountUpdate: choiceControl<MutationState>('Account settings update', {
			group: MUTATIONS,
			description:
				'How the PUT behind Update Changes in the account settings drawer answers. `success` raises "Account settings updated successfully", `error` raises "Failed to update account settings".',
			options: MUTATION_STATES,
			value: 'success',
		}),
		serviceUpdate: choiceControl<MutationState>('Service config update', {
			group: MUTATIONS,
			description:
				'How the PUT behind Save on a service answers. `error` raises "Failed to update service config", `loading` leaves Save spinning.',
			options: MUTATION_STATES,
			value: 'success',
		}),
	},
	handlers: (values, response) => [
		rest.get(
			'http://localhost/api/v1/integrations/:integrationId',
			builtInIntegrationNotFound,
		),

		rest.put(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/:id/services/:serviceId',
			mutationResolver(values.serviceUpdate, async (req, res, ctx) => {
				const body = (await req.json()) as CloudintegrationtypesUpdatableServiceDTO;

				setServiceSignals(String(req.params.serviceId), body.config ?? {});

				return res(ctx.status(200), ctx.json({ status: 'success', data: null }));
			}),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/:id/services/:serviceId',
			response.json((req) =>
				serviceResponse(values.provider, String(req.params.serviceId), true),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/:id/services',
			response.json(() =>
				servicesMetadataResponse(values.provider, values.services, true),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/services/:serviceId',
			response.json((req) =>
				serviceResponse(values.provider, String(req.params.serviceId), false),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/services',
			response.json(() =>
				servicesMetadataResponse(values.provider, values.services, false),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/credentials',
			response.json(() => credentialsResponse()),
		),

		rest.post(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/check_in',
			(_req, res, ctx) =>
				res(ctx.status(200), ctx.json({ status: 'success', data: null })),
		),

		rest.post(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts',
			mutationResolver(values.accountCreate, async (req, res, ctx) => {
				const body = (await req.json()) as CloudintegrationtypesPostableAccountDTO;

				return res(
					ctx.status(201),
					ctx.json(
						createdAccountResponse(
							values.provider,
							body.config?.gcp?.connectionMethod,
						),
					),
				);
			}),
		),

		rest.put(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/:id',
			mutationResolver(values.accountUpdate, (req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json(
						accountResponse(
							values.provider,
							String(req.params.id),
							values.gcpConnectionMethod,
						),
					),
				),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts/:id',
			accountResolver(
				values.provider,
				values.newAccountCheckIn,
				response.json((req) =>
					accountResponse(
						values.provider,
						String(req.params.id),
						values.gcpConnectionMethod,
					),
				),
			),
		),

		rest.get(
			'http://localhost/api/v1/cloud_integrations/:cloudProvider/accounts',
			response.json(() =>
				accountsResponse(
					values.provider,
					values.accounts,
					values.gcpConnectionMethod,
				),
			),
		),
	],
	config: (values) => ({
		route: `/integrations/${values.provider}`,
	}),
	effect: (values) => {
		seedServiceSignals(values.provider, values.services, values.enabledServices);
	},
});

export type CloudIntegrationArgs = PageStoryArgs<typeof cloudIntegrationMocks>;

/**
 * A failed check leaves every gate open, so the API decides; a pending one keeps
 * them all shut.
 */
const passes = (args: CloudIntegrationArgs, permission: string): boolean =>
	args.authzState === 'error' ||
	(args.authzState === 'loaded' &&
		accessFor(args.access, args.permissions, args.revoked).permissions.has(
			permission,
		));

export const canList = (args: CloudIntegrationArgs): boolean =>
	passes(args, 'list:cloud-integration');
export const canRead = (args: CloudIntegrationArgs): boolean =>
	passes(args, 'read:cloud-integration');
export const canCreate = (args: CloudIntegrationArgs): boolean =>
	passes(args, 'create:cloud-integration');
export const canUpdate = (args: CloudIntegrationArgs): boolean =>
	passes(args, 'update:cloud-integration');
export const canDelete = (args: CloudIntegrationArgs): boolean =>
	passes(args, 'delete:cloud-integration');

/** The hero, which the list guard replaces, has answered. */
const showsHero = (args: CloudIntegrationArgs): boolean =>
	args.dataState === 'loaded' && canList(args);

/** The hero offers Integrate Now only once the account list has answered with none. */
export const offersIntegrateNow = (args: CloudIntegrationArgs): boolean =>
	showsHero(args) && args.accounts === 0;

/** The hero shows the account picker and Edit Account only once accounts have answered. */
export const offersAccountActions = (args: CloudIntegrationArgs): boolean =>
	showsHero(args) && args.accounts > 0;

/** Integrate Now is there and opens the connect flow. */
export const canConnect = (args: CloudIntegrationArgs): boolean =>
	offersIntegrateNow(args) && canCreate(args);

/** The services panes render: the open catalogue, or a connected account that can be read. */
export const showsServices = (args: CloudIntegrationArgs): boolean =>
	showsHero(args) && (args.accounts === 0 || canRead(args));

/** The page picks its first service before it can render it. */
export const untilLoaded = { timeout: 20_000 };

export const expectToast = async (text: RegExp): Promise<void> => {
	await waitFor(() => expect(getToastText(text)).toBeVisible(), {
		timeout: 10_000,
	});
};

/** A gated button swallows clicks while its permission check is in flight. */
export const clickWhenEnabled = async (button: HTMLElement): Promise<void> => {
	await waitFor(
		() => expect(button).not.toHaveAttribute('aria-disabled', 'true'),
		untilLoaded,
	);
	await userEvent.click(button);
};

export const openConnectFlow = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await clickWhenEnabled(
		await within(canvasElement).findByTestId(
			'cloud-integrate-now-btn',
			undefined,
			untilLoaded,
		),
	);
};

export const connectAwsAccount = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openConnectFlow(canvasElement);
	await userEvent.click(
		await screen.findByRole('combobox', undefined, untilLoaded),
	);
	await userEvent.click(await screen.findByText('US East (N. Virginia)'));
	await userEvent.click(
		await screen.findByRole('checkbox', { name: /us-east-1/i }),
	);
	await userEvent.click(
		await screen.findByRole('button', { name: /generate command/i }),
	);
};

export const connectAzureAccount = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openConnectFlow(canvasElement);
	const [region, resourceGroups] = await screen.findAllByRole(
		'combobox',
		undefined,
		untilLoaded,
	);

	await userEvent.click(region);
	await userEvent.click(
		await screen.findByText('Australia East (australiaeast)'),
	);
	await userEvent.type(resourceGroups, 'prod-platform-rg{Enter}');
	await userEvent.click(
		await screen.findByRole('button', { name: /generate command/i }),
	);
};

/**
 * The popup mounts, search row included, a few frames before it opens, and its
 * positioner ignores the pointer until then.
 */
const openGcpCombobox = async (testId: string): Promise<void> => {
	const trigger = screen.getByTestId(testId);

	await userEvent.click(trigger);
	await waitFor(
		() => expect(trigger).toHaveAttribute('data-popup-open'),
		untilLoaded,
	);
};

const selectGcpRegion = async (label: string): Promise<void> => {
	await openGcpCombobox('gcp-deployment-region-select');
	await userEvent.type(
		screen.getByTestId('gcp-deployment-region-select-search'),
		`${label}{Enter}`,
	);
};

const addGcpProjectId = async (
	testId: string,
	projectId: string,
): Promise<void> => {
	await openGcpCombobox(testId);
	await userEvent.type(
		await screen.findByPlaceholderText('Type a project ID and press Enter'),
		`${projectId}{Enter}`,
	);
};

export const connectGcpAccount = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openConnectFlow(canvasElement);
	await userEvent.type(
		await screen.findByTestId(
			'gcp-account-name-input-field',
			undefined,
			untilLoaded,
		),
		'acme-org',
	);
	await userEvent.type(
		screen.getByTestId('gcp-deployment-project-id-input-field'),
		'acme-deploy-123',
	);
	await selectGcpRegion('Mumbai');
	await addGcpProjectId('gcp-project-ids-select', 'project-a');
	await userEvent.click(screen.getByTestId('gcp-connect-account-btn'));
};

export const openGcpAgentSetup = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openConnectFlow(canvasElement);
	await userEvent.click(
		await screen.findByTestId(
			'gcp-connection-method-agent',
			undefined,
			untilLoaded,
		),
	);
	await screen.findByTestId('gcp-generate-command-btn', undefined, untilLoaded);
};

export const generateGcpAgentCommand = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openGcpAgentSetup(canvasElement);
	await userEvent.type(
		screen.getByTestId('gcp-deployment-project-id-input-field'),
		'signoz-prod-4471',
	);
	await selectGcpRegion('Council Bluffs');
	await userEvent.click(screen.getByTestId('gcp-generate-command-btn'));
};

export const openEditAccount = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByText(
			/edit account/i,
			undefined,
			untilLoaded,
		),
	);
	await screen.findByRole('dialog', undefined, untilLoaded);
};

export const updateAwsAccount = async (
	canvasElement: HTMLElement,
): Promise<void> => {
	await openEditAccount(canvasElement);
	await userEvent.click(
		await screen.findByRole('checkbox', { name: /us-east-2/i }),
	);
	await clickWhenEnabled(
		await screen.findByRole('button', { name: /update changes/i }),
	);
};

export const updateGcpProjects = async (
	canvasElement: HTMLElement,
	projectId: string,
): Promise<void> => {
	await openEditAccount(canvasElement);
	await addGcpProjectId('gcp-edit-project-ids-select', projectId);
	await clickWhenEnabled(
		await screen.findByRole('button', { name: /update changes/i }),
	);
};

export const updateTaggedAccount = async (
	canvasElement: HTMLElement,
	tag: string,
): Promise<void> => {
	await openEditAccount(canvasElement);
	const dialog = await screen.findByRole('dialog');

	await userEvent.type(await within(dialog).findByRole('combobox'), tag);
	const option = await screen.findByText(tag, {
		selector: '.ant-select-item-option-content',
	});

	// The drawer disables pointer events outside itself, which the portalled popup is.
	await userEvent.click(option, { pointerEventsCheck: 0 });
	await clickWhenEnabled(
		await screen.findByRole('button', { name: /update changes/i }),
	);
};
