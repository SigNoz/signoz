import { CONNECTOR_LOGOS, type ConnectorLogoKey } from './constants';

export function hasConnectorLogo(
	iconKey: string | null | undefined,
): iconKey is ConnectorLogoKey {
	return (
		!!iconKey && Object.prototype.hasOwnProperty.call(CONNECTOR_LOGOS, iconKey)
	);
}
