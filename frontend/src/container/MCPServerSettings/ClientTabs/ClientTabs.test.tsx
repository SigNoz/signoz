import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { openInNewTab } from 'utils/navigation';

import ClientTabs from './ClientTabs';
import { MCP_CLIENTS } from '../clients';

jest.mock('utils/navigation', () => ({
	openInNewTab: jest.fn(),
}));

const MCP_ENDPOINT = 'https://mcp.us.signoz.cloud/mcp';
const defaultProps = {
	endpoint: MCP_ENDPOINT,
	activeTab: MCP_CLIENTS[0].key,
	onTabChange: jest.fn(),
	onCopySnippet: jest.fn(),
	onInstallClick: jest.fn(),
	onDocsLinkClick: jest.fn(),
};

describe('ClientTabs', () => {
	it('lists the supported clients in setup order with Claude Code first', () => {
		render(<ClientTabs {...defaultProps} />);

		expect(
			screen.getAllByTestId(/^mcp-clients-item-/).map((tab) => tab.textContent),
		).toStrictEqual([
			'Claude Code',
			'Claude Desktop',
			'Codex',
			'Antigravity',
			'VS Code',
			'Grok Build',
			'Other',
		]);
		expect(
			screen.getByTestId('mcp-client-snippet-claude-code'),
		).toHaveTextContent(
			`claude mcp add --scope user --transport http signoz ${MCP_ENDPOINT}`,
		);
	});

	it('shows the endpoint and connector instructions for Claude Desktop', () => {
		render(<ClientTabs {...defaultProps} activeTab="claude-desktop" />);

		expect(
			screen.getByTestId('mcp-client-snippet-claude-desktop'),
		).toHaveTextContent(MCP_ENDPOINT);
		expect(
			screen.getByTestId('mcp-client-instructions-claude-desktop'),
		).toHaveTextContent('Customize → Connectors');
	});

	it('copies the remote MCP configuration using Antigravity’s serverUrl field', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ClientTabs {...defaultProps} activeTab="antigravity" />);

		await user.click(screen.getByTestId('mcp-copy-antigravity'));

		expect(defaultProps.onCopySnippet).toHaveBeenCalledWith(
			'antigravity',
			JSON.stringify(
				{ mcpServers: { signoz: { serverUrl: MCP_ENDPOINT } } },
				null,
				2,
			),
		);
		expect(
			screen.getByTestId('mcp-client-instructions-antigravity'),
		).toHaveTextContent('mcp_config.json');
	});

	it('offers the Grok Build config and installs through its Cursor URI handler', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ClientTabs {...defaultProps} activeTab="grok-build" />);

		const snippet = screen.getByTestId('mcp-client-snippet-grok-build');
		expect(JSON.parse(snippet.textContent ?? '')).toStrictEqual({
			mcpServers: { signoz: { url: MCP_ENDPOINT } },
		});
		await user.click(screen.getByTestId('mcp-install-grok-build'));

		expect(defaultProps.onInstallClick).toHaveBeenCalledWith('grok-build');
		const url = new URL(jest.mocked(openInNewTab).mock.calls[0][0]);
		expect(url.protocol).toBe('cursor:');
		expect(url.hostname).toBe('anysphere.cursor-deeplink');
		expect(url.pathname).toBe('/mcp/install');
		expect(url.searchParams.get('name')).toBe('signoz');
		expect(JSON.parse(atob(url.searchParams.get('config') ?? ''))).toStrictEqual({
			url: MCP_ENDPOINT,
		});
	});

	it('shows the Copilot configuration for the VS Code workspace root', () => {
		render(<ClientTabs {...defaultProps} activeTab="vscode" />);

		const snippet = screen.getByTestId('mcp-client-snippet-vscode');
		expect(JSON.parse(snippet.textContent ?? '')).toStrictEqual({
			mcpServers: {
				signoz: { type: 'http', url: MCP_ENDPOINT, tools: ['*'] },
			},
		});
		expect(screen.getByTestId('mcp-clients')).toHaveTextContent(
			/\.mcp\.json.*workspace root/,
		);
	});

	it('passes the server URL and HTTP transport to the VS Code installer', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ClientTabs {...defaultProps} activeTab="vscode" />);

		await user.click(screen.getByTestId('mcp-install-vscode'));

		expect(openInNewTab).toHaveBeenCalledWith(
			`vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: 'signoz', type: 'http', url: MCP_ENDPOINT }))}`,
		);
	});

	it('disables install and copy when the endpoint is missing', () => {
		render(<ClientTabs {...defaultProps} endpoint="" activeTab="grok-build" />);

		expect(screen.getByTestId('mcp-install-grok-build')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('mcp-copy-grok-build')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});
});
