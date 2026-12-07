import { StreamingToolCall } from '../../types';

const RESERVED_MCP_PREFIXES = [
	'mcp__signoz__',
	'mcp__shell__',
	'mcp__assistant__',
];

export function isExternalConnectorTool(toolCall: StreamingToolCall): boolean {
	if (toolCall.iconKey === 'datadog') {
		return true;
	}
	return (
		toolCall.toolName.startsWith('mcp__') &&
		!RESERVED_MCP_PREFIXES.some((prefix) => toolCall.toolName.startsWith(prefix))
	);
}
