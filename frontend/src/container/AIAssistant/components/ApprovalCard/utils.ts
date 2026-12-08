import type { ApprovalEventDTO } from '@signozhq/noz-client';
import {
	CONNECTOR_WRITE_ACTION_TYPE,
	type ConnectorApprovalDiffPayload,
} from 'api/ai-assistant/connectors.types';

export function isConnectorWriteApproval(approval: ApprovalEventDTO): boolean {
	return String(approval.actionType) === CONNECTOR_WRITE_ACTION_TYPE;
}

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
			connectionId:
				typeof connectorRecord.connectionId === 'string'
					? connectorRecord.connectionId
					: undefined,
			connectorKey:
				typeof connectorRecord.connectorKey === 'string'
					? connectorRecord.connectorKey
					: undefined,
			displayName:
				typeof connectorRecord.displayName === 'string'
					? connectorRecord.displayName
					: undefined,
			namespaceSlug:
				typeof connectorRecord.namespaceSlug === 'string'
					? connectorRecord.namespaceSlug
					: undefined,
			toolName:
				typeof connectorRecord.toolName === 'string'
					? connectorRecord.toolName
					: undefined,
		},
		arguments:
			rawArgs && typeof rawArgs === 'object'
				? (rawArgs as Record<string, unknown>)
				: undefined,
	};
}
