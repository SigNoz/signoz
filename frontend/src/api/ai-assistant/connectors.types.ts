/** Namespaces the AI service keeps for its own MCP servers. */
export const RESERVED_NAMESPACE_SLUGS = ['signoz', 'shell', 'assistant'];

export interface ConnectorApprovalDiffPayload {
	connector: {
		connectionId?: string;
		connectorKey?: string;
		displayName?: string;
		namespaceSlug?: string;
		toolName?: string;
	};
	arguments?: Record<string, unknown>;
}
