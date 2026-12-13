import type { ApprovalEventDTO } from '@signozhq/noz-client';
import {
	CONNECTOR_WRITE_ACTION_TYPE,
	type ConnectorApprovalDiffPayload,
} from 'api/ai-assistant/connectors.types';

export function isConnectorWriteApproval(approval: ApprovalEventDTO): boolean {
	return String(approval.actionType) === CONNECTOR_WRITE_ACTION_TYPE;
}

const asString = (value: unknown): string | undefined =>
	typeof value === 'string' ? value : undefined;

// noz-client types `diff` as an untyped record, so the connector_write shape is checked at runtime.
export function extractConnectorApprovalPayload(
	diff: ApprovalEventDTO['diff'],
): ConnectorApprovalDiffPayload | null {
	if (!diff || typeof diff !== 'object') {
		return null;
	}
	const record = diff as Record<string, unknown>;
	const rawConnector = record.connector;
	if (!rawConnector || typeof rawConnector !== 'object') {
		return null;
	}
	const connectorRecord = rawConnector as Record<string, unknown>;
	const rawArgs = record.arguments;
	return {
		connector: {
			connectionId: asString(connectorRecord.connectionId),
			connectorKey: asString(connectorRecord.connectorKey),
			displayName: asString(connectorRecord.displayName),
			namespaceSlug: asString(connectorRecord.namespaceSlug),
			toolName: asString(connectorRecord.toolName),
		},
		arguments:
			rawArgs && typeof rawArgs === 'object'
				? (rawArgs as Record<string, unknown>)
				: undefined,
	};
}
