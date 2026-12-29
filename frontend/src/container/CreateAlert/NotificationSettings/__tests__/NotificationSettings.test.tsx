import { fireEvent, render, screen } from '@testing-library/react';
import * as createAlertContext from 'container/CreateAlert/context';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';

import NotificationSettings from '../NotificationSettings';

jest.mock(
	'container/CreateAlert/NotificationSettings/MultipleNotifications',
	() => ({
		__esModule: true,
		default: (): JSX.Element => (
			<div data-testid="multiple-notifications">MultipleNotifications</div>
		),
	}),
);
jest.mock(
	'container/CreateAlert/NotificationSettings/NotificationMessage',
	() => ({
		__esModule: true,
		default: (): JSX.Element => (
			<div data-testid="notification-message">NotificationMessage</div>
		),
	}),
);

jest.mock(
	'container/CreateAlert/NotificationSettings/NotificationBody/NotificationBody',
	() => ({
		__esModule: true,
		default: (): JSX.Element => (
			<div data-testid="notification-body">NotificationBody</div>
		),
	}),
);

jest.mock('../NotificationBody/useDefaultTemplateBody', () => ({
	__esModule: true,
	default: jest.fn(),
}));

const { default: useDefaultTemplateBody } = jest.requireMock(
	'../NotificationBody/useDefaultTemplateBody',
);

jest.mock('hooks/alerts/useIsNotificationTemplateEnabled', () => ({
	useIsNotificationTemplateEnabled: jest.fn(() => false),
}));

const { useIsNotificationTemplateEnabled } = jest.requireMock(
	'hooks/alerts/useIsNotificationTemplateEnabled',
);

jest.mock('container/CreateAlert/utils', () => ({
	...jest.requireActual('container/CreateAlert/utils'),
}));

const initialNotificationSettings =
	createMockAlertContextState().notificationSettings;
const mockSetNotificationSettings = jest.fn();
jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
	createMockAlertContextState({
		setNotificationSettings: mockSetNotificationSettings,
	}),
);

const REPEAT_NOTIFICATIONS_TEXT = 'Repeat notifications';
const ENTER_TIME_INTERVAL_TEXT = 'Enter time interval...';

describe('NotificationSettings', () => {
	it('renders the notification settings tab with step number 3 and default values', () => {
		render(<NotificationSettings />);
		expect(screen.getByText('Notification settings')).toBeInTheDocument();
		expect(screen.getByText('3')).toBeInTheDocument();
		expect(screen.getByTestId('multiple-notifications')).toBeInTheDocument();
		expect(screen.getByTestId('notification-message')).toBeInTheDocument();
		expect(screen.getByText(REPEAT_NOTIFICATIONS_TEXT)).toBeInTheDocument();
		expect(
			screen.getByText(
				'Send periodic notifications while the alert condition remains active.',
			),
		).toBeInTheDocument();
	});

	it('swaps the message for the template body with notification templates on', () => {
		useIsNotificationTemplateEnabled.mockReturnValueOnce(true);
		render(<NotificationSettings />);

		expect(screen.getByTestId('notification-body')).toBeInTheDocument();
		expect(screen.queryByTestId('notification-message')).not.toBeInTheDocument();
	});

	it('fills the hidden body with the default with notification templates off', () => {
		render(<NotificationSettings />);

		expect(useDefaultTemplateBody).toHaveBeenCalledWith(
			expect.objectContaining({
				alertType: createMockAlertContextState().alertType,
				value: initialNotificationSettings.notificationBody,
			}),
		);
	});

	describe('Repeat notifications', () => {
		it('renders the repeat notifications with inputs hidden when the repeat notifications switch is off', () => {
			render(<NotificationSettings />);
			expect(screen.getByText(REPEAT_NOTIFICATIONS_TEXT)).toBeInTheDocument();
			expect(screen.getByText('Every')).not.toBeVisible();
			expect(
				screen.getByPlaceholderText(ENTER_TIME_INTERVAL_TEXT),
			).not.toBeVisible();
		});

		it('toggles the repeat notifications switch and shows the inputs', () => {
			render(<NotificationSettings />);
			expect(screen.getByText(REPEAT_NOTIFICATIONS_TEXT)).toBeInTheDocument();

			expect(screen.getByText('Every')).not.toBeVisible();
			expect(
				screen.getByPlaceholderText(ENTER_TIME_INTERVAL_TEXT),
			).not.toBeVisible();

			fireEvent.click(screen.getByRole('switch'));

			expect(screen.getByText('Every')).toBeVisible();
			expect(screen.getByPlaceholderText(ENTER_TIME_INTERVAL_TEXT)).toBeVisible();
		});

		it('updates state when the repeat notifications input is changed', () => {
			jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
				createMockAlertContextState({
					setNotificationSettings: mockSetNotificationSettings,
					notificationSettings: {
						...initialNotificationSettings,
						reNotification: {
							...initialNotificationSettings.reNotification,
							enabled: true,
						},
					},
				}),
			);

			render(<NotificationSettings />);
			expect(screen.getByText(REPEAT_NOTIFICATIONS_TEXT)).toBeInTheDocument();

			fireEvent.change(screen.getByPlaceholderText(ENTER_TIME_INTERVAL_TEXT), {
				target: { value: '13' },
			});

			expect(mockSetNotificationSettings).toHaveBeenLastCalledWith({
				type: 'SET_RE_NOTIFICATION',
				payload: {
					enabled: true,
					value: 13,
					unit: 'min',
					conditions: [],
				},
			});
		});
	});
});
