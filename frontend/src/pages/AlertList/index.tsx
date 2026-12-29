import { useCallback, useMemo } from 'react';
import { Tabs, TabsProps } from 'antd';
import { useAppLocation } from 'lib/router/useAppLocation';
import ConfigureIcon from 'assets/AlertHistory/ConfigureIcon';
import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';
import ROUTES from 'constants/routes';
import AllAlertRules from 'container/ListAlertRules';
import { PlannedDowntime } from 'container/PlannedDowntime/PlannedDowntime';
import RoutingPolicies from 'container/RoutingPolicies';
import TriggeredAlerts from 'container/TriggeredAlerts';
import { useIsNotificationTemplateEnabled } from 'hooks/alerts/useIsNotificationTemplateEnabled';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import { GalleryVerticalEnd, Pyramid } from '@signozhq/icons';
import cx from 'classnames';
import AlertDetails from 'pages/AlertDetails';
import ChannelsEdit from 'pages/ChannelsEdit';
import ChannelsNew from 'pages/ChannelsNew';

import NotificationChannels from './NotificationChannels/NotificationChannels';
import NotificationTemplates from './NotificationTemplates/NotificationTemplates';
import NotificationTemplatesEdit from './NotificationTemplates/NotificationTemplatesEdit';
import NotificationTemplatesNew from './NotificationTemplates/NotificationTemplatesNew';

import { AlertListSubTabs, AlertListTabs } from './types';

import './AlertList.styles.scss';

interface ConfigurationSidebarItem {
	key: AlertListSubTabs;
	label: string;
	itemKey: string;
}

const CONFIGURATION_SIDEBAR_ITEMS: ConfigurationSidebarItem[] = [
	{
		key: AlertListSubTabs.CHANNELS,
		label: 'Notification Channels',
		itemKey: 'configuration-sidebar-channels',
	},
	{
		key: AlertListSubTabs.NOTIFICATION_TEMPLATES,
		label: 'Notification Templates',
		itemKey: 'configuration-sidebar-notification-templates',
	},
	{
		key: AlertListSubTabs.ROUTING_POLICIES,
		label: 'Routing Policies',
		itemKey: 'configuration-sidebar-routing-policies',
	},
	{
		key: AlertListSubTabs.PLANNED_DOWNTIME,
		label: 'Planned Downtime',
		itemKey: 'configuration-sidebar-planned-downtime',
	},
];

function AllAlertList(): JSX.Element {
	const urlQuery = useUrlQuery();
	const location = useAppLocation();
	const { safeNavigate } = useSafeNavigate();
	const isTemplatesEnabled = useIsNotificationTemplateEnabled();

	const tab = urlQuery.get('tab');
	const subTab = urlQuery.get('subTab');
	const isRuleDetails =
		location.pathname === ROUTES.ALERT_HISTORY ||
		location.pathname === ROUTES.ALERT_OVERVIEW;
	const isChannelsNew = location.pathname === ROUTES.CHANNELS_NEW;
	const isChannelsEdit = location.pathname.startsWith('/alerts/channels/edit/');
	const isChannelDetails = isChannelsNew || isChannelsEdit;
	// With the flag off the template routes fall back to the channels list.
	const isTemplatesNewRoute =
		location.pathname === ROUTES.NOTIFICATION_TEMPLATES_NEW;
	const isTemplatesEditRoute = location.pathname.startsWith(
		'/alerts/notification-templates/edit/',
	);
	const isTemplatesRoute = isTemplatesNewRoute || isTemplatesEditRoute;
	const isTemplatesNew = isTemplatesNewRoute && isTemplatesEnabled;
	const isTemplatesEdit = isTemplatesEditRoute && isTemplatesEnabled;
	const isDetailsView = isRuleDetails || isChannelDetails || isTemplatesRoute;

	const sidebarItems = useMemo(
		() =>
			CONFIGURATION_SIDEBAR_ITEMS.filter(
				(item) =>
					isTemplatesEnabled || item.key !== AlertListSubTabs.NOTIFICATION_TEMPLATES,
			),
		[isTemplatesEnabled],
	);

	const getActiveTab = useCallback((): string => {
		if (isRuleDetails) {
			return AlertListTabs.ALERT_RULES;
		}
		if (isChannelDetails || isTemplatesRoute) {
			return AlertListTabs.CONFIGURATION;
		}
		if (
			tab === AlertListTabs.CHANNELS ||
			tab === AlertListTabs.ROUTING_POLICIES ||
			tab === AlertListTabs.PLANNED_DOWNTIME
		) {
			return AlertListTabs.CONFIGURATION;
		}
		return tab || AlertListTabs.ALERT_RULES;
	}, [isRuleDetails, isChannelDetails, isTemplatesRoute, tab]);

	const getActiveSubTab = useCallback((): AlertListSubTabs => {
		if (isTemplatesNew || isTemplatesEdit) {
			return AlertListSubTabs.NOTIFICATION_TEMPLATES;
		}
		if (isChannelDetails || isTemplatesRoute) {
			return AlertListSubTabs.CHANNELS;
		}
		if (tab === AlertListTabs.CHANNELS) {
			return AlertListSubTabs.CHANNELS;
		}
		if (tab === AlertListTabs.ROUTING_POLICIES) {
			return AlertListSubTabs.ROUTING_POLICIES;
		}
		if (tab === AlertListTabs.PLANNED_DOWNTIME) {
			return AlertListSubTabs.PLANNED_DOWNTIME;
		}
		if (
			subTab === AlertListSubTabs.CHANNELS ||
			subTab === AlertListSubTabs.ROUTING_POLICIES ||
			subTab === AlertListSubTabs.PLANNED_DOWNTIME
		) {
			return subTab;
		}
		if (
			subTab === AlertListSubTabs.NOTIFICATION_TEMPLATES &&
			isTemplatesEnabled
		) {
			return subTab;
		}
		return AlertListSubTabs.CHANNELS;
	}, [
		isTemplatesNew,
		isTemplatesEdit,
		isChannelDetails,
		isTemplatesRoute,
		tab,
		subTab,
		isTemplatesEnabled,
	]);

	const handleTopTabChange = useCallback(
		(newTab: string): void => {
			const queryParams = new URLSearchParams();
			queryParams.set('tab', newTab);

			if (newTab === AlertListTabs.CONFIGURATION) {
				const currentSubTab = getActiveSubTab();
				queryParams.set('subTab', currentSubTab);
			}

			safeNavigate(`/alerts?${queryParams.toString()}`);
		},
		[getActiveSubTab, safeNavigate],
	);

	// A details page shows its parent tab as active, so a click on that tab must
	// still navigate back to the list; antd only fires onChange for a new key.
	const handleTopTabClick = useCallback(
		(clickedTab: string): void => {
			if (clickedTab === getActiveTab() && !isDetailsView) {
				return;
			}
			handleTopTabChange(clickedTab);
		},
		[getActiveTab, handleTopTabChange, isDetailsView],
	);

	const handleSubTabChange = useCallback(
		(newSubTab: AlertListSubTabs): void => {
			const queryParams = new URLSearchParams();
			queryParams.set('tab', AlertListTabs.CONFIGURATION);
			queryParams.set('subTab', newSubTab);
			safeNavigate(`/alerts?${queryParams.toString()}`);
		},
		[safeNavigate],
	);

	const activeSubTab = getActiveSubTab();

	const configurationTab = useMemo(
		() => (
			<div className="alert-configuration-container">
				<div
					className="alert-configuration-sidebar"
					data-testid="alert-configuration-sidebar"
				>
					{sidebarItems.map((item) => (
						<button
							key={item.key}
							type="button"
							className={cx('sidebar-nav-item', {
								active: activeSubTab === item.key,
							})}
							onClick={(): void => handleSubTabChange(item.key)}
							data-testid={item.itemKey}
						>
							<span className="sidebar-nav-item-label">{item.label}</span>
						</button>
					))}
				</div>
				<div
					className="alert-configuration-content"
					data-testid="alert-configuration-content"
				>
					{activeSubTab === AlertListSubTabs.CHANNELS && (
						<div className="alert-rules-container">
							{isChannelsNew && <ChannelsNew />}
							{isChannelsEdit && <ChannelsEdit />}
							{!isChannelDetails && <NotificationChannels />}
						</div>
					)}
					{activeSubTab === AlertListSubTabs.NOTIFICATION_TEMPLATES && (
						<div className="alert-rules-container">
							{isTemplatesNew && <NotificationTemplatesNew />}
							{isTemplatesEdit && <NotificationTemplatesEdit />}
							{!isTemplatesNew && !isTemplatesEdit && <NotificationTemplates />}
						</div>
					)}
					{activeSubTab === AlertListSubTabs.ROUTING_POLICIES && (
						<div className="alert-rules-container">
							<RoutingPolicies />
						</div>
					)}
					{activeSubTab === AlertListSubTabs.PLANNED_DOWNTIME && (
						<div className="alert-rules-container">
							<PlannedDowntime />
						</div>
					)}
				</div>
			</div>
		),
		[
			activeSubTab,
			sidebarItems,
			handleSubTabChange,
			isTemplatesNew,
			isTemplatesEdit,
			isChannelsNew,
			isChannelsEdit,
			isChannelDetails,
		],
	);

	const items: TabsProps['items'] = [
		{
			label: (
				<div className="periscope-tab top-level-tab">
					<GalleryVerticalEnd size={14} />
					Triggered Alerts
				</div>
			),
			key: AlertListTabs.TRIGGERED_ALERTS,
			children: <TriggeredAlerts />,
		},
		{
			label: (
				<div className="periscope-tab top-level-tab">
					<Pyramid size={14} />
					Alert Rules
				</div>
			),
			key: AlertListTabs.ALERT_RULES,
			children: (
				<div className="alert-rules-container">
					{isRuleDetails ? <AlertDetails /> : <AllAlertRules />}
				</div>
			),
		},
		{
			label: (
				<div className="periscope-tab top-level-tab">
					<ConfigureIcon width={14} height={14} />
					Configuration
				</div>
			),
			key: AlertListTabs.CONFIGURATION,
			children: configurationTab,
		},
	];

	return (
		<Tabs
			destroyInactiveTabPane
			items={items}
			activeKey={getActiveTab()}
			onTabClick={handleTopTabClick}
			className={`alerts-container ${isDetailsView ? 'alert-details-tabs' : ''}`}
			tabBarExtraContent={
				<HeaderRightSection
					enableAnnouncements={false}
					enableShare
					enableFeedback
				/>
			}
		/>
	);
}

export default AllAlertList;
