import { mockCodeMirrorDomApis } from 'components/QueryBuilderV2/QueryV2/__tests__/codemirrorDomMocks';
import ROUTES from 'constants/routes';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen, userEvent } from 'tests/test-utils';

import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import NotificationTemplatesEdit from '../NotificationTemplatesEdit';

const ERROR_RATE = NOTIFICATION_TEMPLATE_SEEDS.find(
	({ type }) => type === 'custom',
) as (typeof NOTIFICATION_TEMPLATE_SEEDS)[number];

const mockCopy = jest.fn();

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, mockCopy],
}));

describe('NotificationTemplatesEdit', () => {
	beforeAll(() => {
		mockCodeMirrorDomApis();
	});

	beforeEach(() => {
		resetMockNotificationTemplates();
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('opens the template from the route in the form', async () => {
		render(<NotificationTemplatesEdit />, undefined, {
			initialRoute: `/alerts/notification-templates/edit/${ERROR_RATE.id}`,
			routePath: ROUTES.NOTIFICATION_TEMPLATES_EDIT,
		});

		await expect(screen.findByTestId('template-name-field')).resolves.toHaveValue(
			ERROR_RATE.name,
		);
		expect(screen.getByTestId('template-description-field')).toHaveValue(
			ERROR_RATE.description ?? '',
		);
		expect(screen.getByTestId('template-edit-header')).toHaveTextContent(
			ERROR_RATE.name,
		);
	});

	it('copies the template ID from beside the name', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<NotificationTemplatesEdit />, undefined, {
			initialRoute: `/alerts/notification-templates/edit/${ERROR_RATE.id}`,
			routePath: ROUTES.NOTIFICATION_TEMPLATES_EDIT,
		});

		await user.click(await screen.findByTestId('copy-template-id'));

		expect(mockCopy).toHaveBeenCalledWith(ERROR_RATE.id);
	});

	it('shows an error when the template does not exist', async () => {
		render(<NotificationTemplatesEdit />, undefined, {
			initialRoute: '/alerts/notification-templates/edit/missing',
			routePath: ROUTES.NOTIFICATION_TEMPLATES_EDIT,
		});

		await expect(
			screen.findByText('Failed to load notification template'),
		).resolves.toBeInTheDocument();
		expect(screen.queryByTestId('template-form')).not.toBeInTheDocument();
	});
});
