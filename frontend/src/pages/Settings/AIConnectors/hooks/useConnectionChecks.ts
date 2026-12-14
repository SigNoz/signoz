import { useState } from 'react';
import { toast } from '@signozhq/ui/toast';
import logEvent from 'api/common/logEvent';
import type { ConnectionSummaryDTO } from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import { AIConnectorEvents, type AIConnectorActionSource } from '../events';
import {
	useRefreshConnectorConnection,
	useTestConnectorConnection,
} from './useConnectors';

type CheckedConnection = Pick<ConnectionSummaryDTO, 'id' | 'connectorKey'>;

interface ConnectionChecks {
	testingId: string | null;
	refreshingId: string | null;
	testConnection: (connection: CheckedConnection) => Promise<void>;
	refreshCatalog: (connection: CheckedConnection) => Promise<void>;
}

export function useConnectionChecks(
	source: AIConnectorActionSource,
): ConnectionChecks {
	const testMutation = useTestConnectorConnection();
	const refreshMutation = useRefreshConnectorConnection();
	const [testingId, setTestingId] = useState<string | null>(null);
	const [refreshingId, setRefreshingId] = useState<string | null>(null);

	const testConnection = async ({
		id,
		connectorKey,
	}: CheckedConnection): Promise<void> => {
		setTestingId(id);
		try {
			const res = await testMutation.mutateAsync({ connectionId: id });
			void logEvent(AIConnectorEvents.Tested, {
				connectorKey,
				connectionId: id,
				source,
				ok: res.ok,
				status: res.status,
				errorCode: res.errorCode ?? undefined,
				toolCount: res.toolCount,
			});
			if (res.ok) {
				toast.success(
					`Connection healthy (${res.toolCount} tools, ${res.resourceCount} resources)`,
				);
			} else {
				toast.danger(res.message || 'Connection test failed.', {
					action: { label: 'Dismiss' },
				});
			}
		} catch (err) {
			const resolved = resolveAssistantError(err, 'Failed to test connection.');
			void logEvent(AIConnectorEvents.Tested, {
				connectorKey,
				connectionId: id,
				source,
				ok: false,
				errorCode: resolved.code,
			});
			toast.danger(resolved.message, { action: { label: 'Dismiss' } });
		} finally {
			setTestingId(null);
		}
	};

	const refreshCatalog = async ({
		id,
		connectorKey,
	}: CheckedConnection): Promise<void> => {
		setRefreshingId(id);
		try {
			const res = await refreshMutation.mutateAsync(id);
			void logEvent(AIConnectorEvents.CatalogRefreshed, {
				connectorKey,
				connectionId: id,
				source,
				toolCount: res.toolCount,
				changedToolCount: res.changedTools.length,
				demotedToolCount: res.demotedTools.length,
			});
			const demotedSuffix =
				res.demotedTools.length > 0
					? ` · ${res.demotedTools.length} modified tools demoted to Ask`
					: '';
			toast.success(`Catalog refreshed (${res.toolCount} tools${demotedSuffix})`);
		} catch (err) {
			toast.danger(
				resolveAssistantError(err, 'Failed to refresh connector catalog.').message,
				{ action: { label: 'Dismiss' } },
			);
		} finally {
			setRefreshingId(null);
		}
	};

	return { testingId, refreshingId, testConnection, refreshCatalog };
}
