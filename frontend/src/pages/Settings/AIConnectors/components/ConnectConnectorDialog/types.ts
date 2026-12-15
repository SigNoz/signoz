import type { CredentialFormValues } from 'pages/Settings/AIConnectors/types';

export interface ConnectConnectorFormValues extends CredentialFormValues {
	displayName: string;
	namespaceSlug: string;
	providerSite: string;
	resourcesEnabled: boolean;
	routingNote: string;
}
