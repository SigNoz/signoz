import { RouteTabProps } from 'components/RouteTab/types';
import { TFunction } from 'i18next';
import { ROLES, USER_ROLES } from 'types/roles';

import {
	billingSettings,
	generalSettings,
	ingestionSettings,
	keyboardShortcuts,
	mcpServerSettings,
	membersSettings,
	multiIngestionSettings,
	mySettings,
	nozConnectorsSettings,
	organizationSettings,
	roleCreate,
	roleDetails,
	roleEdit,
	rolesSettings,
	serviceAccountsSettings,
} from './config';

export const getRoutes = (
	userRole: ROLES | null,
	isGatewayEnabled: boolean,
	isWorkspaceBlocked: boolean,
	isCloudUser: boolean,
	isEnterpriseSelfHostedUser: boolean,
	isAIAssistantEnabled: boolean,
	t: TFunction,
): RouteTabProps['routes'] => {
	const settings = [];

	const isAdmin = userRole === USER_ROLES.ADMIN;

	if (isWorkspaceBlocked) {
		settings.push(...organizationSettings(t));

		settings.push(...membersSettings(t));

		if (isAdmin) {
			settings.push(...mySettings(t));
		}

		settings.push(...billingSettings(t));

		if (isAdmin) {
			settings.push(...keyboardShortcuts(t));
		}

		return settings;
	}

	settings.push(...generalSettings(t));

	if (isGatewayEnabled) {
		settings.push(...multiIngestionSettings(t));
	}

	if (isCloudUser && !isGatewayEnabled) {
		settings.push(...ingestionSettings(t));
	}

	// Visible to all authenticated users
	settings.push(
		...organizationSettings(t),
		...membersSettings(t),
		...serviceAccountsSettings(t),
		...rolesSettings(t),
		...roleCreate(t),
		...roleDetails(t),
		...roleEdit(t),
	);

	if (isCloudUser || isEnterpriseSelfHostedUser) {
		settings.push(...billingSettings(t));
	}

	settings.push(
		...mySettings(t),
		...keyboardShortcuts(t),
		...mcpServerSettings(t),
	);

	if (isAIAssistantEnabled) {
		settings.push(...nozConnectorsSettings(t));
	}

	return settings;
};
