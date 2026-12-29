import { ErrorCodeDTO } from '@signozhq/noz-client';
import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorToolPolicyDTO,
	type UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';
import { createErrorResponse, rest, server } from 'mocks-server/server';
import { logEventMock } from '__tests__/logEventMock';
import { holdResponse } from 'tests/holdResponse';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ConnectionDetailDrawer from '../components/ConnectionDetailDrawer/ConnectionDetailDrawer';
import { AIConnectorEvents } from '../events';
import {
	AI_BACKEND_URL,
	CATALOG_BY_KEY,
	CONNECTION_ID,
	CONNECTION_URL,
	EXISTING_DETAIL,
	IF_MATCH_GENERATION,
	connectorReadHandlers,
	eventCalls,
} from './fixtures';

function renderDrawer(initialRoute = '/settings/ai-connectors'): void {
	render(
		<ConnectionDetailDrawer
			connectionId={CONNECTION_ID}
			catalogByKey={CATALOG_BY_KEY}
			isAdmin
			onClose={jest.fn()}
		/>,
		undefined,
		{ initialRoute },
	);
}

function recordPatch(): jest.Mock<
	void,
	[UpdateConnectionRequestDTO, string | null]
> {
	const onPatch = jest.fn<void, [UpdateConnectionRequestDTO, string | null]>();
	server.use(
		rest.patch(CONNECTION_URL, async (req, res, ctx) => {
			onPatch(await req.json(), req.headers.get('If-Match'));
			return res(ctx.json(EXISTING_DETAIL));
		}),
	);
	return onPatch;
}

describe('ConnectionDetailDrawer', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		server.use(...connectorReadHandlers());
	});

	it('filters the tool list from the toolSearch URL param', async () => {
		renderDrawer('/settings/ai-connectors?toolSearch=create_monitor');

		await expect(
			screen.findByTestId('connector-tool-row-create_monitor'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('connector-tool-row-list_dashboards'),
		).not.toBeInTheDocument();
	});

	it('moves a toolPage past the last page back to the last page', async () => {
		renderDrawer('/settings/ai-connectors?toolPage=2');

		await expect(
			screen.findByTestId('connector-tool-row-create_monitor'),
		).resolves.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByTestId('pagination-total-count')).toHaveTextContent(
				'Showing 1 - 2 of 2 tools',
			),
		);
	});

	it('saves a single tool policy against the current config generation', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPatch = recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('tool-policy-create_monitor-off'));

		await waitFor(() =>
			expect(onPatch).toHaveBeenCalledWith(
				{ toolPolicies: { create_monitor: ConnectorToolPolicyDTO.off } },
				IF_MATCH_GENERATION,
			),
		);
	});

	it('logs a single tool policy change', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('tool-policy-create_monitor-off'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'set_tool_policy',
						toolName: 'create_monitor',
						policy: ConnectorToolPolicyDTO.off,
					},
				],
			]),
		);
	});

	it('logs pausing the connector', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('drawer-enabled-switch'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'pause',
					},
				],
			]),
		);
	});

	it('does not log an update when the save fails', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDetailFetch = jest.fn() as jest.MockedFunction<() => void>;
		server.use(
			rest.get(CONNECTION_URL, (_req, res, ctx) => {
				onDetailFetch();
				return res(ctx.json(EXISTING_DETAIL));
			}),
			rest.patch(
				CONNECTION_URL,
				createErrorResponse(
					409,
					ErrorCodeDTO.connector_generation_conflict,
					'stale',
				),
			),
		);

		renderDrawer();

		await user.click(await screen.findByTestId('drawer-enabled-switch'));

		// A generation conflict refetches the detail once the failed save settles.
		await waitFor(() => expect(onDetailFetch).toHaveBeenCalledTimes(2));
		expect(eventCalls(AIConnectorEvents.Updated)).toHaveLength(0);
	});

	it('logs a credential rotation without the credential values', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('rotate-credentials-toggle'));
		await user.click(await screen.findByTestId('rotate-cred-api_key-field'));
		await user.paste('new-api-key');
		await user.click(screen.getByTestId('rotate-cred-app_key-field'));
		await user.paste('new-app-key');
		await user.click(screen.getByTestId('rotate-credentials-submit'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'rotate_credentials',
						authMode: ConnectorAuthModeDTO.api_app_key,
					},
				],
			]),
		);
		expect(JSON.stringify(logEventMock.mock.calls)).not.toMatch(
			/new-api-key|new-app-key/,
		);
	});

	it('logs a saved routing note without its text', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.clear(
			await screen.findByTestId('drawer-routing-note-input-field'),
		);
		await user.paste('Only for billing-team monitors');
		await user.click(await screen.findByTestId('drawer-save-note-button'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'save_routing_note',
					},
				],
			]),
		);
		expect(JSON.stringify(logEventMock.mock.calls)).not.toMatch(/billing-team/);
	});

	it('logs a cleared routing note', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.clear(
			await screen.findByTestId('drawer-routing-note-input-field'),
		);
		await user.click(await screen.findByTestId('drawer-save-note-button'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'clear_routing_note',
					},
				],
			]),
		);
	});

	it('applies a bulk policy action from the Bulk actions menu', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPatch = recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() =>
			expect(onPatch).toHaveBeenCalledWith(
				{ bulkToolPolicy: BulkToolPolicyActionDTO.auto_read_only },
				IF_MATCH_GENERATION,
			),
		);
	});

	it('logs a bulk policy action', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Updated)).toStrictEqual([
				[
					AIConnectorEvents.Updated,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
						action: 'bulk_tool_policy',
						bulkAction: BulkToolPolicyActionDTO.auto_read_only,
					},
				],
			]),
		);
	});

	it('disables every row policy toggle while a bulk action is saving', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const patch = holdResponse();
		server.use(
			rest.patch(CONNECTION_URL, async (_req, res, ctx) => {
				await patch.held;
				return res(ctx.json(EXISTING_DETAIL));
			}),
		);

		renderDrawer();

		const groups = [
			await screen.findByTestId('tool-policy-group-list_dashboards'),
			screen.getByTestId('tool-policy-group-create_monitor'),
		];
		groups.forEach((group) => expect(group).not.toHaveAttribute('data-disabled'));

		await user.click(screen.getByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() =>
			groups.forEach((group) => expect(group).toHaveAttribute('data-disabled')),
		);
		patch.release();
	});

	it('deletes the connection after confirming in the drawer', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onDelete = jest.fn<void, [string | null]>();
		server.use(
			rest.delete(CONNECTION_URL, (req, res, ctx) => {
				onDelete(req.headers.get('If-Match'));
				return res(ctx.status(204));
			}),
		);

		renderDrawer();

		await user.click(await screen.findByTestId('drawer-delete-button'));
		await user.click(
			await screen.findByTestId('delete-connector-alert-dialog-confirm'),
		);

		await waitFor(() =>
			expect(onDelete).toHaveBeenCalledWith(IF_MATCH_GENERATION),
		);
		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.Deleted)).toStrictEqual([
				[
					AIConnectorEvents.Deleted,
					{
						connectorKey: 'datadog',
						connectionId: CONNECTION_ID,
					},
				],
			]),
		);
	});
});
