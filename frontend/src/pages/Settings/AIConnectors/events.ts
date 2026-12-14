// Never send credentials, display names, namespace slugs or routing note text.
export enum AIConnectorEvents {
	PageViewed = 'AI Assistant: Connectors page viewed',
	ConnectDialogOpened = 'AI Assistant: Connector connect dialog opened',
	Connected = 'AI Assistant: Connector connected',
	ConnectFailed = 'AI Assistant: Connector connect failed',
	DetailsOpened = 'AI Assistant: Connector details opened',
	Tested = 'AI Assistant: Connector tested',
	CatalogRefreshed = 'AI Assistant: Connector catalog refreshed',
	Updated = 'AI Assistant: Connector updated',
	UpdateFailed = 'AI Assistant: Connector update failed',
	Deleted = 'AI Assistant: Connector deleted',
	Requested = 'AI Assistant: Connector requested',
}

export const AIConnectorActionSource = {
	List: 'list',
	Detail: 'detail',
	Link: 'link',
} as const;
export type AIConnectorActionSource =
	(typeof AIConnectorActionSource)[keyof typeof AIConnectorActionSource];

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
