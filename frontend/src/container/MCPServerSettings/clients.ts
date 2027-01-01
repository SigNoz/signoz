import { DOCS_BASE_URL } from 'constants/app';

export const MCP_DOCS_URL = `${DOCS_BASE_URL}/docs/ai/signoz-mcp-server/`;
export const MCP_USE_CASES_URL = `${DOCS_BASE_URL}/docs/ai/use-cases/`;

interface McpClient {
	key: string;
	label: string;
	docsUrl: string;
	instructions: string;
	snippet?: (endpoint: string) => string;
	installUrl?: (endpoint: string) => string;
}

export const MCP_CLIENTS: McpClient[] = [
	{
		key: 'claude-code',
		label: 'Claude Code',
		docsUrl: `${MCP_DOCS_URL}?client=cloud-claude-code`,
		snippet: (endpoint): string =>
			`claude mcp add --scope user --transport http signoz ${endpoint}`,
		instructions:
			'Run the command in your terminal. In Claude Code, run /mcp, select signoz and choose Authenticate.',
	},
	{
		key: 'claude-desktop',
		label: 'Claude Desktop',
		docsUrl: `${MCP_DOCS_URL}?client=cloud-claude-desktop`,
		instructions:
			'Open Customize → Connectors. Choose + Add → Add custom connector, paste the URL above and select Continue → Add → Connect.',
	},
	{
		key: 'codex',
		label: 'Codex',
		docsUrl: `${MCP_DOCS_URL}?client=cloud-codex`,
		snippet: (endpoint): string => `codex mcp add signoz --url ${endpoint}`,
		instructions:
			'Run the command in your terminal. If your browser doesn’t open, run codex mcp login signoz.',
	},
	{
		key: 'antigravity',
		label: 'Antigravity',
		docsUrl: `${MCP_DOCS_URL}?client=cloud-antigravity`,
		snippet: (endpoint): string =>
			JSON.stringify({ mcpServers: { signoz: { serverUrl: endpoint } } }, null, 2),
		instructions:
			'In the Agent pane, open … → MCP Servers → Manage MCP Servers → View raw config. Add the configuration above to mcp_config.json, save and choose Authenticate.',
	},
	{
		key: 'vscode',
		label: 'VS Code',
		docsUrl:
			'https://code.visualstudio.com/docs/agents/reference/mcp-configuration#_portable-configuration',
		snippet: (endpoint): string =>
			JSON.stringify(
				{
					mcpServers: {
						signoz: { type: 'http', url: endpoint, tools: ['*'] },
					},
				},
				null,
				2,
			),
		installUrl: (endpoint): string => {
			const config = { name: 'signoz', type: 'http', url: endpoint };
			return `vscode:mcp/install?${encodeURIComponent(JSON.stringify(config))}`;
		},
		instructions:
			'Or configure GitHub Copilot by adding the JSON above to .mcp.json at your workspace root.',
	},
	{
		key: 'grok-build',
		label: 'Grok Build',
		docsUrl: `${MCP_DOCS_URL}?client=cloud-grok`,
		snippet: (endpoint): string =>
			JSON.stringify({ mcpServers: { signoz: { url: endpoint } } }, null, 2),
		installUrl: (endpoint): string => {
			// Grok Build still registers the Cursor install URI.
			const config = btoa(JSON.stringify({ url: endpoint }));
			return `cursor://anysphere.cursor-deeplink/mcp/install?name=signoz&config=${encodeURIComponent(config)}`;
		},
		instructions:
			'Or add the configuration above to .cursor/mcp.json and restart Grok Build.',
	},
	{
		key: 'other',
		label: 'Other',
		docsUrl: MCP_DOCS_URL,
		instructions:
			'Add a remote MCP server named SigNoz and paste the endpoint URL above. If prompted, choose Streamable HTTP for the transport and OAuth for authentication.',
	},
];
