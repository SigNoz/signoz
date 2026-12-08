import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import logEvent from 'api/common/logEvent';
import RouteTab from 'components/RouteTab';
import { FeatureKeys } from 'constants/features';
import ROUTES from 'constants/routes';
import { routeConfig } from 'container/SideNav/config';
import { buildNavUrl, getQueryString } from 'container/SideNav/helper';
import { settingsNavSections } from 'container/SideNav/menuItems';
import NavItem from 'container/SideNav/NavItem/NavItem';
import { SidebarItem } from 'container/SideNav/sideNav.types';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import { Cog } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import { USER_ROLES } from 'types/roles';
import { isModifierKeyPressed } from 'utils/app';
import { openInNewTab } from 'utils/navigation';

import { getRoutes } from './utils';

import './Settings.styles.scss';

function SettingsPage(): JSX.Element {
	const { pathname, search } = useAppLocation();

	const { user, featureFlags, trialInfo, isFetchingActiveLicense } =
		useAppContext();
	const { isCloudUser, isEnterpriseSelfHostedUser } = useGetTenantLicense();
	const isAIAssistantEnabled = useIsAIAssistantEnabled();

	const [settingsMenuItems, setSettingsMenuItems] = useState<SidebarItem[]>(
		settingsNavSections.flatMap((section) => section.items),
	);

	const isAdmin = user.role === USER_ROLES.ADMIN;
	const isEditor = user.role === USER_ROLES.EDITOR;
	const isViewer = user.role === USER_ROLES.VIEWER;

	const isWorkspaceBlocked = trialInfo?.workSpaceBlock || false;

	const { t } = useTranslation(['routes']);

	const isGatewayEnabled =
		featureFlags?.find((feature) => feature.name === FeatureKeys.GATEWAY)
			?.active || false;

	// eslint-disable-next-line sonarjs/cognitive-complexity
	useEffect(() => {
		setSettingsMenuItems((prevItems) => {
			let updatedItems = [...prevItems];

			if (trialInfo?.workSpaceBlock && !isFetchingActiveLicense) {
				updatedItems = updatedItems.map((item) => ({
					...item,
					isEnabled:
						item.key === ROUTES.BILLING ||
						item.key === ROUTES.MEMBERS_SETTINGS ||
						item.key === ROUTES.ORG_SETTINGS ||
						!!(
							isAdmin &&
							(item.key === ROUTES.MY_SETTINGS || item.key === ROUTES.SHORTCUTS)
						),
				}));

				return updatedItems;
			}

			if (isCloudUser) {
				// Visible to all authenticated users
				updatedItems = updatedItems.map((item) => ({
					...item,
					isEnabled:
						item.key === ROUTES.BILLING ||
						item.key === ROUTES.ROLES_SETTINGS ||
						item.key === ROUTES.ROLE_CREATE ||
						item.key === ROUTES.ROLE_DETAILS ||
						item.key === ROUTES.ROLE_EDIT ||
						item.key === ROUTES.SERVICE_ACCOUNTS_SETTINGS ||
						item.key === ROUTES.MEMBERS_SETTINGS ||
						item.key === ROUTES.ORG_SETTINGS ||
						item.key === ROUTES.INGESTION_SETTINGS
							? true
							: item.isEnabled,
				}));

				if (isAdmin) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.INTEGRATIONS ||
							item.key === ROUTES.SHORTCUTS ||
							item.key === ROUTES.MCP_SERVER ||
							item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}

				if (isEditor) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.INTEGRATIONS ||
							item.key === ROUTES.SHORTCUTS ||
							item.key === ROUTES.MCP_SERVER ||
							item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}

				if (isViewer) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.MCP_SERVER || item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}
			}

			if (isEnterpriseSelfHostedUser) {
				// Visible to all authenticated users
				updatedItems = updatedItems.map((item) => ({
					...item,
					isEnabled:
						item.key === ROUTES.BILLING ||
						item.key === ROUTES.ROLES_SETTINGS ||
						item.key === ROUTES.ROLE_CREATE ||
						item.key === ROUTES.ROLE_DETAILS ||
						item.key === ROUTES.ROLE_EDIT ||
						item.key === ROUTES.SERVICE_ACCOUNTS_SETTINGS ||
						item.key === ROUTES.MEMBERS_SETTINGS ||
						item.key === ROUTES.ORG_SETTINGS ||
						item.key === ROUTES.INGESTION_SETTINGS
							? true
							: item.isEnabled,
				}));

				if (isAdmin) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.INTEGRATIONS ||
							item.key === ROUTES.MCP_SERVER ||
							item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}

				if (isEditor) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.INTEGRATIONS ||
							item.key === ROUTES.MCP_SERVER ||
							item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}

				if (isViewer) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled:
							item.key === ROUTES.MCP_SERVER || item.key === ROUTES.NOZ_CONNECTORS
								? true
								: item.isEnabled,
					}));
				}
			}

			if (!isCloudUser && !isEnterpriseSelfHostedUser) {
				// Visible to all authenticated users
				updatedItems = updatedItems.map((item) => ({
					...item,
					isEnabled:
						item.key === ROUTES.ROLES_SETTINGS ||
						item.key === ROUTES.ROLE_CREATE ||
						item.key === ROUTES.ROLE_DETAILS ||
						item.key === ROUTES.ROLE_EDIT ||
						item.key === ROUTES.SERVICE_ACCOUNTS_SETTINGS ||
						item.key === ROUTES.MEMBERS_SETTINGS ||
						item.key === ROUTES.ORG_SETTINGS ||
						(isAIAssistantEnabled && item.key === ROUTES.NOZ_CONNECTORS)
							? true
							: item.isEnabled,
				}));

				if (isAdmin) {
					updatedItems = updatedItems.map((item) => ({
						...item,
						isEnabled: item.key === ROUTES.MEMBERS_SETTINGS ? true : item.isEnabled,
					}));
				}

				// disable billing and integrations for non-cloud users
				updatedItems = updatedItems.map((item) => ({
					...item,
					isEnabled:
						item.key === ROUTES.BILLING || item.key === ROUTES.INTEGRATIONS
							? false
							: item.isEnabled,
				}));
			}

			return updatedItems;
		});
	}, [
		isAdmin,
		isEditor,
		isViewer,
		isCloudUser,
		isEnterpriseSelfHostedUser,
		isAIAssistantEnabled,
		isFetchingActiveLicense,
		trialInfo?.workSpaceBlock,
		pathname,
	]);

	const routes = useMemo(
		() =>
			getRoutes(
				user.role,
				isGatewayEnabled,
				isWorkspaceBlocked,
				isCloudUser,
				isEnterpriseSelfHostedUser,
				t,
			),
		[
			user.role,
			isGatewayEnabled,
			isWorkspaceBlocked,
			isCloudUser,
			isEnterpriseSelfHostedUser,
			t,
		],
	);

	const onClickHandler = useCallback(
		(key: string, event: MouseEvent | null) => {
			const params = new URLSearchParams(search);
			const availableParams = routeConfig[key];

			const queryString = getQueryString(availableParams || [], params);
			const url = buildNavUrl(key, queryString);

			if (pathname !== key) {
				if (event && isModifierKeyPressed(event)) {
					openInNewTab(url);
				} else {
					navigate(url, {
						state: { from: pathname },
					});
				}
			}
		},
		[pathname, search],
	);

	const handleMenuItemClick = (event: MouseEvent, item: SidebarItem): void => {
		onClickHandler(item?.key as string, event);
	};

	const isActiveNavItem = (key: string): boolean => {
		if (
			pathname.startsWith(ROUTES.ROLES_SETTINGS) &&
			key === ROUTES.ROLES_SETTINGS
		) {
			return true;
		}

		return pathname === key;
	};

	return (
		<div className="settings-page">
			<header className="settings-page-header">
				<div
					className="settings-page-header-title"
					data-testid="settings-page-title"
				>
					<Cog size={16} />
					Settings
				</div>
			</header>

			<div className="settings-page-content-container">
				<div className="settings-page-sidenav" data-testid="settings-page-sidenav">
					{settingsNavSections.map((section) => {
						const enabledItems = section.items.filter((sectionItem) =>
							settingsMenuItems.some(
								(item) => item.key === sectionItem.key && item.isEnabled,
							),
						);
						if (enabledItems.length === 0) {
							return null;
						}
						return (
							<div
								key={section.key}
								data-testid={`settings-nav-section-${section.key}`}
								className={`settings-nav-section${
									section.hasDivider ? ' settings-nav-section--with-divider' : ''
								}`}
							>
								{section.title && (
									<div className="settings-nav-section-title">{section.title}</div>
								)}
								{enabledItems.map((item) => (
									<NavItem
										key={item.key}
										item={item}
										isActive={isActiveNavItem(item.key as string)}
										isDisabled={false}
										showIcon={false}
										onClick={(event): void => {
											void logEvent('Settings V2: Menu clicked', {
												menuLabel: item.label,
												menuRoute: item.key,
											});
											handleMenuItemClick(event as unknown as MouseEvent, item);
										}}
										dataTestId={item.itemKey}
									/>
								))}
							</div>
						);
					})}
				</div>

				<div className="settings-page-content">
					<RouteTab
						routes={routes}
						activeKey={pathname}
						tabBarStyle={{ display: 'none' }}
					/>
				</div>
			</div>
		</div>
	);
}

export default SettingsPage;
