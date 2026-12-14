import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorToolPolicyDTO,
	type UpdateConnectionRequestDTO,
} from '@signozhq/noz-client';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ConnectionDetailDrawer from '../components/ConnectionDetailDrawer/ConnectionDetailDrawer';
import {
	AI_BACKEND_URL,
	CATALOG_BY_KEY,
	CONNECTION_ID,
	CONNECTION_URL,
	EXISTING_DETAIL,
	IF_MATCH_GENERATION,
	connectorReadHandlers,
} from './fixtures';

function renderDrawer(initialRoute = '/settings/ai-connectors'): void {
	render(
		<ConnectionDetailDrawer
			connectionId={CONNECTION_ID}
			catalogByKey={CATALOG_BY_KEY}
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
		server.use(setupAuthzAdmin(), ...connectorReadHandlers());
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

	it('applies a bulk policy action from the Bulk actions menu', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPatch = recordPatch();

		renderDrawer();

		const group = await screen.findByTestId('tool-policy-group-list_dashboards');
		await waitFor(() => expect(group).not.toHaveAttribute('data-disabled'));
		await user.click(screen.getByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() =>
			expect(onPatch).toHaveBeenCalledWith(
				{ bulkToolPolicy: BulkToolPolicyActionDTO.auto_read_only },
				IF_MATCH_GENERATION,
			),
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
		await waitFor(() =>
			groups.forEach((group) =>
				expect(group).not.toHaveAttribute('data-disabled'),
			),
		);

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

		const remove = await screen.findByTestId('drawer-delete-button');
		await waitFor(() => expect(remove).not.toHaveAttribute('aria-busy'));
		await user.click(remove);
		await user.click(
			await screen.findByTestId('delete-connector-alert-dialog-confirm'),
		);

		await waitFor(() =>
			expect(onDelete).toHaveBeenCalledWith(IF_MATCH_GENERATION),
		);
	});

	it('rotates credentials with trimmed values and closes the form', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPatch = recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('rotate-credentials-toggle'));
		await user.click(screen.getByTestId('rotate-cred-api_key-field'));
		await user.paste('  new-api-key  ');
		await user.click(screen.getByTestId('rotate-cred-app_key-field'));
		await user.paste('new-app-key');
		const submit = screen.getByTestId('rotate-credentials-submit');
		await waitFor(() =>
			expect(submit).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(submit);

		await waitFor(() =>
			expect(onPatch).toHaveBeenCalledWith(
				{
					authMode: ConnectorAuthModeDTO.api_app_key,
					credentials: { api_key: 'new-api-key', app_key: 'new-app-key' },
				},
				IF_MATCH_GENERATION,
			),
		);
		await expect(
			screen.findByTestId('rotate-credentials-toggle'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('rotate-credentials-panel'),
		).not.toBeInTheDocument();
	});

	it('closes the rotation form on cancel without saving', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onPatch = recordPatch();

		renderDrawer();

		await user.click(await screen.findByTestId('rotate-credentials-toggle'));
		await user.click(screen.getByTestId('rotate-credentials-cancel'));

		expect(
			screen.queryByTestId('rotate-credentials-panel'),
		).not.toBeInTheDocument();
		expect(onPatch).not.toHaveBeenCalled();
	});
});
