import ROUTES from 'constants/routes';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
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
} from '../mocks';
import NotificationTemplates from '../NotificationTemplates';

const [LATENCY, , K8S] = NOTIFICATION_TEMPLATE_SEEDS;

describe('NotificationTemplates', () => {
	beforeEach(() => {
		resetMockNotificationTemplates();
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('lists every template with its author', async () => {
		render(<NotificationTemplates />);

		await expect(
			screen.findByTestId(`template-row-${LATENCY.id}-name`),
		).resolves.toHaveTextContent(LATENCY.name);
		expect(
			screen.getByTestId(`template-row-${K8S.id}-created-by`),
		).toHaveTextContent(K8S.createdBy);
		expect(screen.getByTestId('templates-count')).toHaveTextContent('3');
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
		await user.click(await screen.findByRole('button', { name: 'Delete' }));

		await waitFor(() =>
			expect(
				screen.queryByTestId(`template-row-${K8S.id}-name`),
			).not.toBeInTheDocument(),
		);
		expect(screen.getByTestId('templates-count')).toHaveTextContent('2');
	});
});
