import type { ConnectorAuthModeDTO } from 'api/ai-assistant/connectors.types';

import type { TOOL_POLICY_FILTERS } from './constants';

export type ToolPolicyFilter = (typeof TOOL_POLICY_FILTERS)[number];

export interface CredentialFormValues {
	authMode: ConnectorAuthModeDTO;
	credentials: Record<string, string>;
}
