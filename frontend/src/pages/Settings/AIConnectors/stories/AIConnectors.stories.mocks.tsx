/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { AI_API_PATH } from 'api/AIAPIInstance';
import { ConnectorStatusDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { rest } from 'msw';

import { accessFor } from '@/storybook/access/access';
import {
	choiceControl,
	countControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { nozGlobalConfigResponse } from '@/storybook/msw/__story_mockdata__/appShell';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	catalogResponse,
	CONNECTION_STATUSES,
	type ConnectionStatus,
	connectionDetail,
	connectionsResponse,
	connectorsDisabledError,
	MAX_CONNECTIONS,
	MAX_TOOLS,
	refreshResponse,
	testResponse,
} from './__story_mockdata__/aiConnectors';

const BACKEND = 'AI Connectors · backend';
const CONNECTIONS = 'AI Connectors · connections';

const AI = `${nozGlobalConfigResponse.data.ai_assistant_url}${AI_API_PATH}/connectors`;

export const aiConnectorsMocks = defineStoryMocks({
	controls: {
		connectorsEnabled: toggleControl('Connectors enabled', {
			group: BACKEND,
			description:
				'Off, the AI backend answers every connectors call with `connectors_disabled`.',
			value: true,
		}),
		connections: countControl('Connections', {
			group: CONNECTIONS,
			value: 2,
			max: MAX_CONNECTIONS,
		}),
		status: choiceControl<ConnectionStatus>('First connection status', {
			group: CONNECTIONS,
			options: CONNECTION_STATUSES,
			value: ConnectorStatusDTO.healthy,
		}),
		tools: countControl('Tools per connection', {
			group: CONNECTIONS,
			description:
				'Tools the drawer lists; the last two are writes that ask first.',
			value: MAX_TOOLS,
			max: MAX_TOOLS,
		}),
	},
	handlers: (values, response) => {
		const { connectorsEnabled, connections, status, tools } = values;
		const detail = (id: string): ReturnType<typeof connectionDetail> =>
			connectionDetail(id, status, tools);

		return [
			// The AI backend's host comes from the global config.
			rest.get('http://localhost/api/v1/global/config', (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(nozGlobalConfigResponse)),
			),

			...(connectorsEnabled
				? [
						rest.get(`${AI}/catalog`, response.json(catalogResponse)),
						rest.get(
							`${AI}/connections`,
							response.json(() => connectionsResponse(connections, status, tools)),
						),
					]
				: [
						rest.get(`${AI}/catalog`, (_req, res, ctx) =>
							res(ctx.status(403), ctx.json(connectorsDisabledError)),
						),
						rest.get(`${AI}/connections`, (_req, res, ctx) =>
							res(ctx.status(403), ctx.json(connectorsDisabledError)),
						),
					]),

			rest.get(`${AI}/connections/:id`, (req, res, ctx) =>
				res(ctx.status(200), ctx.json(detail(String(req.params.id)))),
			),
			rest.post(`${AI}/connections`, (_req, res, ctx) =>
				res(ctx.status(201), ctx.json(detail('conn-datadog-prod'))),
			),
			rest.patch(`${AI}/connections/:id`, (req, res, ctx) =>
				res(ctx.status(200), ctx.json(detail(String(req.params.id)))),
			),
			rest.delete(`${AI}/connections/:id`, (_req, res, ctx) =>
				res(ctx.status(204)),
			),
			rest.post(`${AI}/connections/:id/test`, (_req, res, ctx) =>
				res(ctx.status(200), ctx.json(testResponse(tools))),
			),
			rest.post(`${AI}/connections/:id/refresh`, (req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json(refreshResponse(String(req.params.id), tools)),
				),
			),
		];
	},
	config: () => ({ route: ROUTES.AI_CONNECTORS }),
});

export type AIConnectorsArgs = PageStoryArgs<typeof aiConnectorsMocks>;

/** The first listed connection, whose Configure button opens the drawer. */
export const FIRST_CONNECTION_ID = 'conn-datadog-prod';

/** Both connector lists and the permission checks answer before a card settles. */
export const untilLoaded = { timeout: 15_000 };

export const LIST_CONNECTOR = 'list:ai-connector';
export const CREATE_CONNECTOR = 'create:ai-connector';
export const READ_CONNECTOR = 'read:ai-connector';
export const UPDATE_CONNECTOR = 'update:ai-connector';
export const DELETE_CONNECTOR = 'delete:ai-connector';

/** Whether the story's grant holds every one of `permissions`. */
export const allows = (
	args: AIConnectorsArgs,
	...permissions: string[]
): boolean => {
	const held = accessFor(
		args.access,
		args.permissions,
		args.revoked,
	).permissions;
	return permissions.every((permission) => held.has(permission));
};

/**
 * The sections render, with their gated controls settled, only once both lists
 * and the permission checks answered, with connectors on and the page's own
 * `list` check passed.
 */
export const showsSections = (args: AIConnectorsArgs): boolean =>
	args.dataState === 'loaded' &&
	args.authzState === 'loaded' &&
	args.connectorsEnabled &&
	allows(args, LIST_CONNECTOR);
