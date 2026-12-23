import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import {
	defaultFeatureFlags,
	fireEvent,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { mockAppLocation } from 'tests/router-mocks';

import AlertList from '../index';

const ALERTS_PATH = '/alerts';
const LIST_ALERT_RULES_TEXT = 'List Alert Rules Component';
const TRIGGERED_ALERTS_TEXT = 'Triggered Alerts';
const ALERT_RULES_TEXT = 'Alert Rules';
const CONFIGURATION_TEXT = 'Configuration';
const NOTIFICATION_CHANNELS_TEXT = 'Notification Channels';
const PLANNED_DOWNTIME_TEXT = 'Planned Downtime';
const ROUTING_POLICIES_TEXT = 'Routing Policies';
const CHANNELS_SUB_TAB = 'channels';
const PLANNED_DOWNTIME_SUB_TAB = 'planned-downtime';
const ROUTING_POLICIES_SUB_TAB = 'routing-policies';
const NOTIFICATION_TEMPLATES_SUB_TAB = 'notification-templates';
const TEMPLATES_SIDEBAR_ID = 'configuration-sidebar-notification-templates';

const withTemplatesFlag = {
	appContextOverrides: {
		featureFlags: [
			...defaultFeatureFlags,
			{
				name: FeatureKeys.USE_NOTIFICATION_TEMPLATE,
				active: true,
				usage: 0,
				usage_limit: -1,
				route: '',
			},
		],
	},
};

let mockUrlQuery: URLSearchParams;
jest.mock('hooks/useUrlQuery', () => ({
	__esModule: true,
	default: (): URLSearchParams => mockUrlQuery,
}));

const mockSafeNavigate = jest.fn();
jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): unknown => ({
		safeNavigate: mockSafeNavigate,
	}),
}));

// Mock components
jest.mock('components/HeaderRightSection/HeaderRightSection', () => ({
	__esModule: true,
	default: function MockHeaderRightSection(): JSX.Element {
		return <div>Header Right Section</div>;
	},
}));
jest.mock('pages/AlertDetails', () => ({
	__esModule: true,
	default: function MockAlertDetails(): JSX.Element {
		return <div>Alert Details Component</div>;
	},
}));
jest.mock('pages/ChannelsNew', () => ({
	__esModule: true,
	default: function MockChannelsNew(): JSX.Element {
		return <div>Channels New Component</div>;
	},
}));
jest.mock('../NotificationChannels/NotificationChannels', () => ({
	__esModule: true,
	default: function MockNotificationChannels(): JSX.Element {
		return <div>Notification Channels Component</div>;
	},
}));
jest.mock('../NotificationTemplates/NotificationTemplates', () => ({
	__esModule: true,
	default: function MockNotificationTemplates(): JSX.Element {
		return <div>Notification Templates Component</div>;
	},
}));
jest.mock('../NotificationTemplates/NotificationTemplatesNew', () => ({
	__esModule: true,
	default: function MockNotificationTemplatesNew(): JSX.Element {
		return <div>Notification Templates New Component</div>;
	},
}));
jest.mock('../NotificationTemplates/NotificationTemplatesEdit', () => ({
	__esModule: true,
	default: function MockNotificationTemplatesEdit(): JSX.Element {
		return <div>Notification Templates Edit Component</div>;
	},
}));
jest.mock('container/PlannedDowntime/PlannedDowntime', () => ({
	PlannedDowntime: function MockPlannedDowntime(): JSX.Element {
		return <div>Planned Downtime Component</div>;
	},
}));
jest.mock('container/RoutingPolicies', () => ({
	__esModule: true,
	default: function MockRoutingPolicies(): JSX.Element {
		return <div>Routing Policies Component</div>;
	},
}));
jest.mock('container/TriggeredAlerts', () => ({
	__esModule: true,
	default: function MockTriggeredAlerts(): JSX.Element {
		return <div>Triggered Alerts Component</div>;
	},
}));
jest.mock('container/ListAlertRules', () => ({
	__esModule: true,
	default: function MockListAlertRules(): JSX.Element {
		return <div>List Alert Rules Component</div>;
	},
}));

const mockLocation = (pathname: string): void => {
	mockAppLocation({ pathname });
};

const mockQueryParams = (params: Record<string, string | null>): void => {
	mockUrlQuery = new URLSearchParams();
	Object.entries(params).forEach(([key, value]) => {
		if (value !== null) {
			mockUrlQuery.set(key, value);
		}
	});
};

const clickTab = (tabText: string): Promise<void> =>
	userEvent.setup().click(screen.getByRole('tab', { name: tabText }));

describe('AlertList', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	describe('Default Rendering', () => {
		it('should render AlertRules tab by default when no tab query param is provided', () => {
			mockQueryParams({});
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText(LIST_ALERT_RULES_TEXT)).toBeInTheDocument();
		});

		it('should render all three main tabs', () => {
			mockQueryParams({});
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText(TRIGGERED_ALERTS_TEXT)).toBeInTheDocument();
			expect(screen.getByText(ALERT_RULES_TEXT)).toBeInTheDocument();
			expect(screen.getByText(CONFIGURATION_TEXT)).toBeInTheDocument();
		});
	});

	describe('Tab Navigation', () => {
		it('should render TriggeredAlerts tab when tab query param is TriggeredAlerts', () => {
			mockQueryParams({ tab: 'TriggeredAlerts' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText('Triggered Alerts Component')).toBeInTheDocument();
		});

		it('should render AlertRules tab when tab query param is AlertRules', () => {
			mockQueryParams({ tab: 'AlertRules' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText(LIST_ALERT_RULES_TEXT)).toBeInTheDocument();
		});

		it('should navigate to TriggeredAlerts tab when clicked', async () => {
			mockQueryParams({ tab: 'AlertRules' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			await clickTab(TRIGGERED_ALERTS_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith('/alerts?tab=TriggeredAlerts');
		});

		it('should navigate to AlertRules tab when clicked', async () => {
			mockQueryParams({ tab: 'TriggeredAlerts' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			await clickTab(ALERT_RULES_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith('/alerts?tab=AlertRules');
		});

		it('should navigate to Configuration tab with default channels subTab when clicked', async () => {
			mockQueryParams({ tab: 'AlertRules' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			await clickTab(CONFIGURATION_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith(
				`/alerts?tab=Configuration&subTab=${CHANNELS_SUB_TAB}`,
			);
		});

		it('navigates to the alert rules list when Alert Rules is clicked on a rule details page', async () => {
			mockQueryParams({ ruleId: 'rule-1' });
			mockLocation('/alerts/overview');

			render(<AlertList />);

			await clickTab(ALERT_RULES_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith('/alerts?tab=AlertRules');
		});

		it('navigates to the channels list when Configuration is clicked on a channel page', async () => {
			mockQueryParams({});
			mockLocation('/alerts/channels/new');

			render(<AlertList />);

			await clickTab(CONFIGURATION_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith(
				`/alerts?tab=Configuration&subTab=${CHANNELS_SUB_TAB}`,
			);
		});

		it('does not navigate when the active list tab is clicked again', async () => {
			mockQueryParams({ tab: 'AlertRules' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			await clickTab(ALERT_RULES_TEXT);

			expect(mockSafeNavigate).not.toHaveBeenCalled();
		});
	});

	describe('Configuration Tab with Secondary Sidebar', () => {
		it('should render Configuration tab with secondary sidebar containing channels, routing policies, and planned downtime', () => {
			mockQueryParams({ tab: 'Configuration' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(
				screen.getByTestId('alert-configuration-sidebar'),
			).toBeInTheDocument();
			expect(screen.getByText(NOTIFICATION_CHANNELS_TEXT)).toBeInTheDocument();
			expect(screen.getByText(ROUTING_POLICIES_TEXT)).toBeInTheDocument();
			expect(screen.getByText(PLANNED_DOWNTIME_TEXT)).toBeInTheDocument();
			expect(
				screen.getByText('Notification Channels Component'),
			).toBeInTheDocument();
		});

		it('should render Routing Policies when subTab is routing-policies', () => {
			mockQueryParams({
				tab: 'Configuration',
				subTab: ROUTING_POLICIES_SUB_TAB,
			});
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText('Routing Policies Component')).toBeInTheDocument();
		});

		it('should render Planned Downtime when subTab is planned-downtime', () => {
			mockQueryParams({
				tab: 'Configuration',
				subTab: PLANNED_DOWNTIME_SUB_TAB,
			});
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText('Planned Downtime Component')).toBeInTheDocument();
		});

		it('should navigate to Routing Policies subtab when clicked in secondary sidebar', () => {
			mockQueryParams({ tab: 'Configuration', subTab: CHANNELS_SUB_TAB });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			fireEvent.click(
				screen.getByTestId('configuration-sidebar-routing-policies'),
			);

			expect(mockSafeNavigate).toHaveBeenCalledWith(
				`/alerts?tab=Configuration&subTab=${ROUTING_POLICIES_SUB_TAB}`,
			);
		});

		it('should navigate to Planned Downtime subtab when clicked in secondary sidebar', () => {
			mockQueryParams({ tab: 'Configuration', subTab: CHANNELS_SUB_TAB });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			fireEvent.click(
				screen.getByTestId('configuration-sidebar-planned-downtime'),
			);

			expect(mockSafeNavigate).toHaveBeenCalledWith(
				`/alerts?tab=Configuration&subTab=${PLANNED_DOWNTIME_SUB_TAB}`,
			);
		});

		it('should support legacy RoutingPolicies query param as Configuration tab', () => {
			mockQueryParams({ tab: 'RoutingPolicies' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText('Routing Policies Component')).toBeInTheDocument();
		});

		it('should support legacy PlannedDowntime query param as Configuration tab', () => {
			mockQueryParams({ tab: 'PlannedDowntime' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.getByText('Planned Downtime Component')).toBeInTheDocument();
		});
	});

	describe('Notification Templates', () => {
		it('hides the sidebar item when the flag is off', () => {
			mockQueryParams({ tab: 'Configuration' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(screen.queryByTestId(TEMPLATES_SIDEBAR_ID)).not.toBeInTheDocument();
		});

		it('shows the sidebar item after channels when the flag is on', () => {
			mockQueryParams({ tab: 'Configuration' });
			mockLocation(ALERTS_PATH);

			render(<AlertList />, undefined, withTemplatesFlag);

			const sidebar = screen.getByTestId('alert-configuration-sidebar');
			expect(sidebar.textContent).toBe(
				'Notification ChannelsNotification TemplatesRouting PoliciesPlanned Downtime',
			);
		});

		it('renders the templates list for its subTab when the flag is on', () => {
			mockQueryParams({
				tab: 'Configuration',
				subTab: NOTIFICATION_TEMPLATES_SUB_TAB,
			});
			mockLocation(ALERTS_PATH);

			render(<AlertList />, undefined, withTemplatesFlag);

			expect(
				screen.getByText('Notification Templates Component'),
			).toBeInTheDocument();
		});

		it('falls back to channels for the templates subTab when the flag is off', () => {
			mockQueryParams({
				tab: 'Configuration',
				subTab: NOTIFICATION_TEMPLATES_SUB_TAB,
			});
			mockLocation(ALERTS_PATH);

			render(<AlertList />);

			expect(
				screen.getByText('Notification Channels Component'),
			).toBeInTheDocument();
		});

		it('renders the create page on its route when the flag is on', () => {
			mockQueryParams({});
			mockLocation(ROUTES.NOTIFICATION_TEMPLATES_NEW);

			render(<AlertList />, undefined, withTemplatesFlag);

			expect(
				screen.getByText('Notification Templates New Component'),
			).toBeInTheDocument();
			expect(screen.getByTestId(TEMPLATES_SIDEBAR_ID)).toHaveClass('active');
		});

		it('renders the channels list on the create route when the flag is off', () => {
			mockQueryParams({});
			mockLocation(ROUTES.NOTIFICATION_TEMPLATES_NEW);

			render(<AlertList />);

			expect(
				screen.getByText('Notification Channels Component'),
			).toBeInTheDocument();
			expect(
				screen.queryByText('Notification Templates New Component'),
			).not.toBeInTheDocument();
		});

		it('navigates to the templates list when Configuration is clicked on the create page', async () => {
			mockQueryParams({});
			mockLocation(ROUTES.NOTIFICATION_TEMPLATES_NEW);

			render(<AlertList />, undefined, withTemplatesFlag);

			await clickTab(CONFIGURATION_TEXT);

			expect(mockSafeNavigate).toHaveBeenCalledWith(
				`/alerts?tab=Configuration&subTab=${NOTIFICATION_TEMPLATES_SUB_TAB}`,
			);
		});

		it('renders the edit page on its route when the flag is on', () => {
			mockQueryParams({});
			mockLocation('/alerts/notification-templates/edit/tpl-high-latency');

			render(<AlertList />, undefined, withTemplatesFlag);

			expect(
				screen.getByText('Notification Templates Edit Component'),
			).toBeInTheDocument();
			expect(screen.getByTestId(TEMPLATES_SIDEBAR_ID)).toHaveClass('active');
		});

		it('renders the channels list on the edit route when the flag is off', () => {
			mockQueryParams({});
			mockLocation('/alerts/notification-templates/edit/tpl-high-latency');

			render(<AlertList />);

			expect(
				screen.getByText('Notification Channels Component'),
			).toBeInTheDocument();
			expect(
				screen.queryByText('Notification Templates Edit Component'),
			).not.toBeInTheDocument();
		});
	});
});
