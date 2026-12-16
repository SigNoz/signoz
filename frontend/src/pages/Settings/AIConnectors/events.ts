import type {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorToolPolicyDTO,
	ConnectorToolSummaryDTO,
} from 'api/ai-assistant/connectors.types';

// Never send credentials, display names, namespace slugs or routing note text.
export enum AIConnectorEvents {
	PageViewed = 'AI Assistant: Connectors page viewed',
	ConnectDialogOpened = 'AI Assistant: Connector connect dialog opened',
	Connected = 'AI Assistant: Connector connected',
	ConnectFailed = 'AI Assistant: Connector connect failed',
	Updated = 'AI Assistant: Connector updated',
	Deleted = 'AI Assistant: Connector deleted',
	Requested = 'AI Assistant: Connector requested',
}

export const AIConnectorUpdateAction = {
	Enable: 'enable',
	Pause: 'pause',
	EnableResources: 'enable_resources',
	DisableResources: 'disable_resources',
	SaveRoutingNote: 'save_routing_note',
	ClearRoutingNote: 'clear_routing_note',
	RotateCredentials: 'rotate_credentials',
	SetToolPolicy: 'set_tool_policy',
	BulkToolPolicy: 'bulk_tool_policy',
} as const;
export type AIConnectorUpdateAction =
	(typeof AIConnectorUpdateAction)[keyof typeof AIConnectorUpdateAction];

type RotateCredentialsAction = typeof AIConnectorUpdateAction.RotateCredentials;
type SetToolPolicyAction = typeof AIConnectorUpdateAction.SetToolPolicy;
type BulkToolPolicyAction = typeof AIConnectorUpdateAction.BulkToolPolicy;

export type ConnectorUpdatedEventProps =
	| {
			action: Exclude<
				AIConnectorUpdateAction,
				RotateCredentialsAction | SetToolPolicyAction | BulkToolPolicyAction
			>;
	  }
	| { action: RotateCredentialsAction; authMode: ConnectorAuthModeDTO }
	| {
			action: SetToolPolicyAction;
			toolName: ConnectorToolSummaryDTO['toolName'];
			policy: ConnectorToolPolicyDTO;
	  }
	| { action: BulkToolPolicyAction; bulkAction: BulkToolPolicyActionDTO };
