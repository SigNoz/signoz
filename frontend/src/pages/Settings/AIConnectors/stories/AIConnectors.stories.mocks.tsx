/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { AI_API_PATH } from 'api/AIAPIInstance';
import { ConnectorStatusDTO } from 'api/ai-assistant/connectors.types';
import ROUTES from 'constants/routes';
import { rest } from 'msw';
import { USER_ROLES } from 'types/roles';

import { accessFor } from '@/storybook/access/access';
import {
	choiceControl,
	countControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import {
	globalConfigResponse,
	nozGlobalConfigResponse,
} from '@/storybook/msw/__story_mockdata__/appShell';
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
		assistantEnabled: toggleControl('Noz enabled', {
			group: BACKEND,
			description:
				'Whether the global config ships an `ai_assistant_url`. Off, the tab only says Noz is not enabled.',
			value: true,
		}),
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
		const { assistantEnabled, connectorsEnabled, connections, status, tools } =
			values;
		const detail = (id: string): ReturnType<typeof connectionDetail> =>
			connectionDetail(id, status, tools);

		return [
			// The tab renders nothing until it knows whether Noz is on.
			rest.get('http://localhost/api/v1/global/config', (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json(
						assistantEnabled ? nozGlobalConfigResponse : globalConfigResponse,
					),
				),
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
	config: () => ({ route: ROUTES.NOZ_CONNECTORS }),
});

export type AIConnectorsArgs = PageStoryArgs<typeof aiConnectorsMocks>;

/** The first listed connection, whose Configure button opens the drawer. */
export const FIRST_CONNECTION_ID = 'conn-datadog-prod';

/** The sections render only once both lists answered, with Noz and connectors on. */
export const showsSections = (args: AIConnectorsArgs): boolean =>
	args.dataState === 'loaded' && args.assistantEnabled && args.connectorsEnabled;

export const isAdmin = (args: AIConnectorsArgs): boolean =>
	accessFor(args.access, args.permissions, args.revoked).legacyRole ===
	USER_ROLES.ADMIN;
