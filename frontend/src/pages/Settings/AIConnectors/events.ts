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

export type ConnectorUpdatedEventProps =
	| {
			action: Exclude<
				AIConnectorUpdateAction,
				| typeof AIConnectorUpdateAction.RotateCredentials
				| typeof AIConnectorUpdateAction.SetToolPolicy
				| typeof AIConnectorUpdateAction.BulkToolPolicy
			>;
	  }
	| {
			action: typeof AIConnectorUpdateAction.RotateCredentials;
			authMode: ConnectorAuthModeDTO;
	  }
	| {
			action: typeof AIConnectorUpdateAction.SetToolPolicy;
			toolName: ConnectorToolSummaryDTO['toolName'];
			policy: ConnectorToolPolicyDTO;
	  }
	| {
			action: typeof AIConnectorUpdateAction.BulkToolPolicy;
			bulkAction: BulkToolPolicyActionDTO;
	  };
