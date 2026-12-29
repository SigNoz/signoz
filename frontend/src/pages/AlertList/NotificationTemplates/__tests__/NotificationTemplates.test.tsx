import { toast } from '@signozhq/ui/toast';
import { TooltipProvider } from '@signozhq/ui/tooltip';
import ROUTES from 'constants/routes';
import {
	setupAuthzAdmin,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { rest } from 'msw';
import { getCurrentLocation } from 'lib/router/navigation';
import { server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import NotificationTemplates from '../NotificationTemplates';
import {
	DEFAULT_BADGE_TOOLTIP,
	MANAGED_BADGE_TOOLTIP,
} from '../table.constants';
import type { NotificationTemplate } from '../types';

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: { success: jest.fn(), danger: jest.fn() },
}));

const seed = (id: string): NotificationTemplate => {
	const found = NOTIFICATION_TEMPLATE_SEEDS.find(
		(template) => template.id === id,
	);
	if (!found) {
		throw new Error(`no seed ${id}`);
	}
	return found;
};

const LATENCY = seed('default-metrics');
const K8S = seed('tpl-pod-restarts');

describe('NotificationTemplates', () => {
	beforeEach(() => {
		resetMockNotificationTemplates();
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('lists every template with its signal and description', async () => {
		render(<NotificationTemplates />);

		await expect(
			screen.findByTestId(`template-row-${LATENCY.id}-name`),
		).resolves.toHaveTextContent(LATENCY.name);
		expect(screen.getByTestId(`template-row-${K8S.id}-signal`)).toHaveTextContent(
			'Metrics',
		);
		expect(
			screen.getByTestId(`template-row-${K8S.id}-description`),
		).toHaveTextContent(K8S.description ?? '');
		expect(screen.getByTestId('templates-count')).toHaveTextContent(
			String(NOTIFICATION_TEMPLATE_SEEDS.length),
		);
	});

	it('marks managed defaults and leaves custom templates unmarked', async () => {
		render(<NotificationTemplates />);

		await screen.findByTestId(`template-row-${LATENCY.id}-name`);
		expect(
			screen.getByTestId(`template-row-${LATENCY.id}-default`),
		).toBeInTheDocument();
		expect(
			screen.getByTestId(`template-row-${LATENCY.id}-managed`),
		).toBeInTheDocument();
		expect(
			screen.queryByTestId(`template-row-${K8S.id}-default`),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId(`template-row-${K8S.id}-managed`),
		).not.toBeInTheDocument();
	});

	it.each([
		['default', DEFAULT_BADGE_TOOLTIP(LATENCY.alertType)],
		['managed', MANAGED_BADGE_TOOLTIP],
	])('explains the %s badge in its tooltip', async (badge, text) => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<TooltipProvider delay={0}>
				<NotificationTemplates />
			</TooltipProvider>,
		);

		await user.hover(
			await screen.findByTestId(`template-row-${LATENCY.id}-${badge}`),
		);

		expect((await screen.findAllByText(text))[0]).toBeInTheDocument();
	});

	it('offers Edit but no Delete on a managed template', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await user.click(await screen.findByTestId(`template-actions-${LATENCY.id}`));
		await screen.findByTestId(`template-actions-${LATENCY.id}-edit`);
		expect(
			screen.queryByTestId(`template-actions-${LATENCY.id}-delete`),
		).not.toBeInTheDocument();
	});

	it('opens a custom template from Edit in its actions menu', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await user.click(await screen.findByTestId(`template-actions-${K8S.id}`));
		const edit = await screen.findByTestId(`template-actions-${K8S.id}-edit`);
		await waitFor(() =>
			expect(edit).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(edit);

		expect(getCurrentLocation().pathname).toBe(
			`/alerts/notification-templates/edit/${K8S.id}`,
		);
	});

	it.each([
		['createdBy', `template-row-${K8S.id}-created-by`],
		['createdAt', `template-row-${K8S.id}-createdAt`],
		['updatedAt', `template-row-${K8S.id}-updatedAt`],
	])('shows %s only once picked in the Columns menu', async (column, cell) => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await screen.findByTestId(`template-row-${K8S.id}-name`);
		expect(screen.queryByTestId(cell)).not.toBeInTheDocument();
		await user.click(screen.getByTestId('templates-columns'));
		await user.click(
			await screen.findByTestId(`templates-columns-column-${column}`),
		);

		await expect(screen.findByTestId(cell)).resolves.toBeInTheDocument();
	});

	it.each([
		[
			'name',
			'asc',
			['tpl-pod-restarts', 'tpl-oncall-brief', 'tpl-payments-oncall'],
		],
		[
			'createdAt',
			'desc',
			['tpl-oncall-brief', 'tpl-payments-oncall', 'tpl-pod-restarts'],
		],
		[
			'updatedAt',
			'desc',
			['tpl-pod-restarts', 'tpl-oncall-brief', 'tpl-payments-oncall'],
		],
	])('sorts by %s %s from the URL', async (columnName, order, expected) => {
		resetMockNotificationTemplates(
			NOTIFICATION_TEMPLATE_SEEDS.filter(({ type }) => type === 'custom'),
		);
		const orderBy = encodeURIComponent(JSON.stringify({ columnName, order }));
		render(<NotificationTemplates />, undefined, {
			initialRoute: `/alerts?orderBy=${orderBy}`,
		});

		const names = await screen.findAllByTestId(/^template-row-.+-name$/);
		expect(names.map((cell) => cell.getAttribute('data-testid'))).toStrictEqual(
			expected.map((id) => `template-row-${id}-name`),
		);
	});

	it('filters the rows by name as the user types', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await screen.findByTestId(`template-row-${LATENCY.id}-name`);
		const search = screen.getByTestId('templates-search-field');
		await waitFor(() => expect(search).toBeEnabled());
		await user.type(search, 'kubernetes');

		expect(
			screen.queryByTestId(`template-row-${LATENCY.id}-name`),
		).not.toBeInTheDocument();
		expect(screen.getByTestId(`template-row-${K8S.id}-name`)).toHaveTextContent(
			K8S.name,
		);
	});

	it('opens the create route from New Template', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		const create = await screen.findByTestId('templates-create');
		await waitFor(() =>
			expect(create).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(create);

		expect(getCurrentLocation().pathname).toBe(ROUTES.NOTIFICATION_TEMPLATES_NEW);
	});

	it('opens the template when its row is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await user.click(await screen.findByTestId(`template-row-${K8S.id}-name`));

		expect(getCurrentLocation().pathname).toBe(
			`/alerts/notification-templates/edit/${K8S.id}`,
		);
	});

	it('deletes a template from its actions menu after confirming', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplates />);

		await user.click(await screen.findByTestId(`template-actions-${K8S.id}`));
		const remove = await screen.findByTestId(`template-actions-${K8S.id}-delete`);
		await waitFor(() =>
			expect(remove).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(remove);
		await user.click(await screen.findByTestId('delete-template-dialog-confirm'));

		await waitFor(() =>
			expect(
				screen.queryByTestId(`template-row-${K8S.id}-name`),
			).not.toBeInTheDocument(),
		);
		expect(screen.getByTestId('templates-count')).toHaveTextContent(
			String(NOTIFICATION_TEMPLATE_SEEDS.length - 1),
		);
	});

	it('does not ask for the templates without the list permission', async () => {
		const onList = jest.fn();
		server.use(
			setupAuthzDenyAll(),
			rest.get('*/api/v1/notification_templates', (_req, res, ctx) => {
				onList();
				return res(ctx.status(403));
			}),
		);
		render(<NotificationTemplates />);

		await expect(
			screen.findByText(/is not authorized/),
		).resolves.toBeInTheDocument();
		expect(onList).not.toHaveBeenCalled();
		expect(screen.queryByTestId('templates-count')).not.toBeInTheDocument();
	});

	it('keeps the template and says why when the delete fails', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		server.use(
			rest.delete('*/api/v1/notification_templates/:id', (_req, res, ctx) =>
				res(
					ctx.status(500),
					ctx.json({
						status: 'error',
						error: { code: 'internal', message: 'boom' },
					}),
				),
			),
		);
		render(<NotificationTemplates />);

		await user.click(await screen.findByTestId(`template-actions-${K8S.id}`));
		const remove = await screen.findByTestId(`template-actions-${K8S.id}-delete`);
		await waitFor(() =>
			expect(remove).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(remove);
		await user.click(await screen.findByTestId('delete-template-dialog-confirm'));

		await waitFor(() =>
			expect(toast.danger).toHaveBeenCalledWith(
				'Failed to delete template',
				expect.objectContaining({ description: 'boom' }),
			),
		);
		expect(screen.getByTestId(`template-row-${K8S.id}-name`)).toBeInTheDocument();
	});
});
