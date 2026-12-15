import {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorToolPolicyDTO,
} from '@signozhq/noz-client';

export const TOOLS_PAGE_SIZE = 10;
export const FIRST_TOOL_PAGE = 1;

export const CONNECT_DISABLED_TOOLTIP = 'Verification in progress';
export const CREDENTIALS_DISABLED_TOOLTIP = 'Saving connector configuration';

export const AI_CONNECTORS_PARAMS = {
	CONNECTION: 'connection',
	TOOL_SEARCH: 'toolSearch',
	TOOL_POLICY: 'toolPolicy',
	TOOL_PAGE: 'toolPage',
} as const;

export const TOOL_POLICY_FILTERS = [
	'all',
	ConnectorToolPolicyDTO.auto,
	ConnectorToolPolicyDTO.ask,
	ConnectorToolPolicyDTO.off,
] as const;

export const CONNECTOR_REQUEST_EVENT = 'AI Assistant: Connector requested';

export const BULK_POLICY_ACTIONS: {
	action: BulkToolPolicyActionDTO;
	label: string;
	confirm?: { title: string; body: string; confirmText: string };
}[] = [
	{
		action: BulkToolPolicyActionDTO.auto_read_only,
		label: 'Auto-approve read tools',
	},
	{ action: BulkToolPolicyActionDTO.ask_all, label: 'Ask for every tool' },
	{
		action: BulkToolPolicyActionDTO.disable_all,
		label: 'Disable all tools',
		confirm: {
			title: 'Disable all tools?',
			body:
				'Noz loses access to every tool on this connector until you turn them back on.',
			confirmText: 'Disable all',
		},
	},
	{
		action: BulkToolPolicyActionDTO.reset_defaults,
		label: 'Reset to defaults',
		confirm: {
			title: 'Reset tool policies?',
			body: 'Every policy you changed goes back to its catalog default.',
			confirmText: 'Reset',
		},
	},
];

export const AUTH_MODE_LABELS: Record<ConnectorAuthModeDTO, string> = {
	[ConnectorAuthModeDTO.api_app_key]: 'API + Application Key',
	[ConnectorAuthModeDTO.bearer_token]: 'Bearer Token',
	[ConnectorAuthModeDTO.custom_headers]: 'Custom Headers',
	[ConnectorAuthModeDTO.oauth2]: 'OAuth 2.0',
	[ConnectorAuthModeDTO.none]: 'No authentication',
};

export const CONNECTOR_CREDENTIAL_DOCS: Record<
	string,
	Partial<Record<ConnectorAuthModeDTO, { url: string; label: string }>>
> = {
	datadog: {
		[ConnectorAuthModeDTO.api_app_key]: {
			url: 'https://docs.datadoghq.com/account_management/api-app-keys/',
			label: 'How to get Datadog API and application keys',
		},
		[ConnectorAuthModeDTO.bearer_token]: {
			url: 'https://docs.datadoghq.com/account_management/personal-access-tokens/',
			label: 'How to get a Datadog access token',
		},
	},
};
