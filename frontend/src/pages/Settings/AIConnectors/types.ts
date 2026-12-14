import type {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorToolPolicyDTO,
} from 'api/ai-assistant/connectors.types';

import type { TOOL_POLICY_FILTERS } from './constants';
import type { AIConnectorUpdateAction } from './events';

export type ToolPolicyFilter = (typeof TOOL_POLICY_FILTERS)[number];

type RotateCredentialsAction = typeof AIConnectorUpdateAction.RotateCredentials;
type SetToolPolicyAction = typeof AIConnectorUpdateAction.SetToolPolicy;
type BulkToolPolicyAction = typeof AIConnectorUpdateAction.BulkToolPolicy;

export type ConnectionUpdateAnalytics =
	| {
			action: Exclude<
				AIConnectorUpdateAction,
				RotateCredentialsAction | SetToolPolicyAction | BulkToolPolicyAction
			>;
	  }
	| { action: RotateCredentialsAction; authMode: ConnectorAuthModeDTO }
	| {
			action: SetToolPolicyAction;
			toolName: string;
			policy: ConnectorToolPolicyDTO;
	  }
	| { action: BulkToolPolicyAction; bulkAction: BulkToolPolicyActionDTO };
