import { RESERVED_NAMESPACE_SLUGS } from 'api/ai-assistant/connectors.types';
import { hasConnectorLogo } from 'components/ConnectorLogo/utils';

import { StreamingToolCall } from '../../types';

const RESERVED_MCP_PREFIXES = RESERVED_NAMESPACE_SLUGS.map(
	(slug) => `mcp__${slug}__`,
);

export function isExternalConnectorTool(toolCall: StreamingToolCall): boolean {
	if (hasConnectorLogo(toolCall.iconKey)) {
		return true;
	}
	return (
		toolCall.toolName.startsWith('mcp__') &&
		!RESERVED_MCP_PREFIXES.some((prefix) => toolCall.toolName.startsWith(prefix))
	);
}
