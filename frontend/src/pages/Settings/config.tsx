import { lazy } from 'react';
import Loadable from 'components/Loadable';
import { RouteTabProps } from 'components/RouteTab/types';
import ROUTES from 'constants/routes';
import { TFunction } from 'i18next';
import {
	Backpack,
	Bot,
	Building,
	Cpu,
	CreditCard,
	Keyboard,
	Plug2,
	Shield,
	Sparkles,
	User,
	Users,
} from '@signozhq/icons';
import { lazyRetry } from 'utils/lazyWithRetries';

const BillingContainer = Loadable(
	() => import('container/BillingContainer/BillingContainer'),
);
const GeneralSettings = Loadable(() => import('container/GeneralSettings'));
const IngestionSettings = Loadable(
	() => import('container/IngestionSettings/IngestionSettings'),
);
const MultiIngestionSettings = Loadable(
	() => import('container/IngestionSettings/MultiIngestionSettings'),
);
const MCPServerSettings = Loadable(
	() => import('container/MCPServerSettings/MCPServerSettings'),
);
const NozConnectorsSettings = Loadable(
	() => import('container/NozConnectorsSettings/NozConnectorsSettings'),
);
const MySettings = Loadable(() => import('container/MySettings'));
const OrganizationSettings = Loadable(
	() => import('container/OrganizationSettings'),
);
const RolesSettings = Loadable(() => import('container/RolesSettings'));
// Loadable's prop type rejects the authz HOC's ComponentType<object>.
const CreateEditRolePage = lazy(() =>
	lazyRetry(() => import('container/RolesSettings/CreateEditRolePage')),
);
const ViewRolePage = Loadable(
	() => import('container/RolesSettings/ViewRolePage'),
);
const MembersSettings = Loadable(() => import('pages/MembersSettings'));
const ServiceAccountsSettings = Loadable(
	() => import('pages/ServiceAccountsSettings'),
);
const Shortcuts = Loadable(() => import('pages/Shortcuts'));

export const organizationSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: OrganizationSettings,
		name: (
			<div className="periscope-tab">
				<Building size={16} /> {t('routes:organization_settings').toString()}
			</div>
		),
		route: ROUTES.ORG_SETTINGS,
		key: ROUTES.ORG_SETTINGS,
	},
];

export const ingestionSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: IngestionSettings,
		name: (
			<div className="periscope-tab">
				<Cpu size={16} /> {t('routes:ingestion_settings').toString()}
			</div>
		),
		route: ROUTES.INGESTION_SETTINGS,
		key: ROUTES.INGESTION_SETTINGS,
	},
];

export const multiIngestionSettings = (
	t: TFunction,
): RouteTabProps['routes'] => [
	{
		Component: MultiIngestionSettings,
		name: (
			<div className="periscope-tab">
				<Cpu size={16} /> {t('routes:ingestion_settings').toString()}
			</div>
		),
		route: ROUTES.INGESTION_SETTINGS,
		key: ROUTES.INGESTION_SETTINGS,
	},
];

export const generalSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: GeneralSettings,
		name: (
			<div className="periscope-tab">
				<Backpack size={16} /> {t('routes:general').toString()}
			</div>
		),
		route: ROUTES.SETTINGS,
		key: ROUTES.SETTINGS,
	},
];

export const billingSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: BillingContainer,
		name: (
			<div className="periscope-tab">
				<CreditCard size={16} /> {t('routes:billing').toString()}
			</div>
		),
		route: ROUTES.BILLING,
		key: ROUTES.BILLING,
	},
];

export const membersSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: MembersSettings,
		name: (
			<div className="periscope-tab">
				<Users size={16} /> {t('routes:members').toString()}
			</div>
		),
		route: ROUTES.MEMBERS_SETTINGS,
		key: ROUTES.MEMBERS_SETTINGS,
	},
];

export const rolesSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: RolesSettings,
		name: (
			<div className="periscope-tab">
				<Shield size={16} /> {t('routes:roles').toString()}
			</div>
		),
		route: ROUTES.ROLES_SETTINGS,
		key: ROUTES.ROLES_SETTINGS,
	},
];

export const roleDetails = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: ViewRolePage,
		name: (
			<div className="periscope-tab">
				<Shield size={16} /> {t('routes:role_details').toString()}
			</div>
		),
		route: ROUTES.ROLE_DETAILS,
		key: ROUTES.ROLE_DETAILS,
	},
];

export const roleEdit = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: CreateEditRolePage,
		name: (
			<div className="periscope-tab">
				<Shield size={16} /> {t('routes:role_edit').toString()}
			</div>
		),
		route: ROUTES.ROLE_EDIT,
		key: ROUTES.ROLE_EDIT,
	},
];

export const roleCreate = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: CreateEditRolePage,
		name: (
			<div className="periscope-tab">
				<Shield size={16} /> {t('routes:role_create').toString()}
			</div>
		),
		route: ROUTES.ROLE_CREATE,
		key: ROUTES.ROLE_CREATE,
	},
];

export const keyboardShortcuts = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: Shortcuts,
		name: (
			<div className="periscope-tab">
				<Keyboard size={16} /> {t('routes:shortcuts').toString()}
			</div>
		),
		route: ROUTES.SHORTCUTS,
		key: ROUTES.SHORTCUTS,
	},
];

export const mySettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: MySettings,
		name: (
			<div className="periscope-tab">
				<User size={16} /> {t('routes:my_settings').toString()}
			</div>
		),
		route: ROUTES.MY_SETTINGS,
		key: ROUTES.MY_SETTINGS,
	},
];

export const serviceAccountsSettings = (
	t: TFunction,
): RouteTabProps['routes'] => [
	{
		Component: ServiceAccountsSettings,
		name: (
			<div className="periscope-tab">
				<Bot size={16} /> {t('routes:service_accounts').toString()}
			</div>
		),
		route: ROUTES.SERVICE_ACCOUNTS_SETTINGS,
		key: ROUTES.SERVICE_ACCOUNTS_SETTINGS,
	},
];

export const mcpServerSettings = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: MCPServerSettings,
		name: (
			<div className="periscope-tab">
				<Sparkles size={16} /> {t('routes:mcp_server').toString()}
			</div>
		),
		route: ROUTES.MCP_SERVER,
		key: ROUTES.MCP_SERVER,
	},
];

export const nozConnectorsSettings = (
	t: TFunction,
): RouteTabProps['routes'] => [
	{
		Component: NozConnectorsSettings,
		name: (
			<div className="periscope-tab">
				<Plug2 size={16} /> {t('routes:ai_connectors').toString()}
			</div>
		),
		route: ROUTES.NOZ_CONNECTORS,
		key: ROUTES.NOZ_CONNECTORS,
	},
];
