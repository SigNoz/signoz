import { useCallback } from 'react';
import { toast } from '@signozhq/ui/toast';
import logEvent from 'api/common/logEvent';
import {
	ConnectorErrorCodeDTO,
	type ConnectionDetailDTO,
	type UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';
import type { UseQueryResult } from 'react-query';

import { AIConnectorEvents } from 'pages/Settings/AIConnectors/events';
import {
	useConnectorConnectionDetail,
	useDeleteConnectorConnection,
	useRefreshConnectorConnection,
	useTestConnectorConnection,
	useUpdateConnectorConnection,
} from 'pages/Settings/AIConnectors/hooks/useConnectors';
import type { ConnectionUpdateAnalytics } from 'pages/Settings/AIConnectors/types';

interface ConnectionDetailActions {
	detailQuery: UseQueryResult<ConnectionDetailDTO>;
	detail: ConnectionDetailDTO | undefined;
	isUpdating: boolean;
	isTesting: boolean;
	isRefreshing: boolean;
	runUpdate: (
		body: UpdateConnectionRequestDTO,
		successMessage: string,
		analytics: ConnectionUpdateAnalytics,
	) => Promise<boolean>;
	handleTest: () => Promise<void>;
	handleRefresh: () => Promise<void>;
	handleDelete: () => Promise<void>;
}

export function useConnectionDetailActions(
	connectionId: string | null,
	onDeleted: () => void,
): ConnectionDetailActions {
	const detailQuery = useConnectorConnectionDetail(connectionId);
	const updateMutation = useUpdateConnectorConnection();
	const deleteMutation = useDeleteConnectorConnection();
	const testMutation = useTestConnectorConnection();
	const refreshMutation = useRefreshConnectorConnection();

	const detail = detailQuery.data;

	const { mutateAsync: updateConnection } = updateMutation;
	const { refetch: refetchDetail } = detailQuery;
	const runUpdate = useCallback(
		async (
			body: UpdateConnectionRequestDTO,
			successMessage: string,
			{ action, attributes }: ConnectionUpdateAnalytics,
		): Promise<boolean> => {
			if (!detail) {
				return false;
			}
			try {
				await updateConnection({
					connectionId: detail.id,
					body,
					configGeneration: detail.configGeneration,
				});
				void logEvent(AIConnectorEvents.Updated, {
					...attributes,
					connectorKey: detail.connectorKey,
					connectionId: detail.id,
					action,
				});
				toast.success(successMessage);
				return true;
			} catch (err) {
				const resolved = resolveAssistantError(err, 'Failed to update connector.');
				toast.danger(resolved.message, { action: { label: 'Dismiss' } });
				if (resolved.code === ConnectorErrorCodeDTO.connector_generation_conflict) {
					void refetchDetail();
				}
				return false;
			}
		},
		[detail, updateConnection, refetchDetail],
	);

	const handleTest = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			const res = await testMutation.mutateAsync({ connectionId: detail.id });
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
			toast.danger(
				resolveAssistantError(err, 'Failed to test connection.').message,
				{ action: { label: 'Dismiss' } },
			);
		}
	};

	const handleRefresh = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			const res = await refreshMutation.mutateAsync(detail.id);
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
		}
	};

	const handleDelete = async (): Promise<void> => {
		if (!detail) {
			return;
		}
		try {
			await deleteMutation.mutateAsync({
				connectionId: detail.id,
				configGeneration: detail.configGeneration,
			});
			void logEvent(AIConnectorEvents.Deleted, {
				connectorKey: detail.connectorKey,
				connectionId: detail.id,
			});
			toast.success(`${detail.displayName} deleted`);
			onDeleted();
		} catch (err) {
			const resolved = resolveAssistantError(err, 'Failed to delete connector.');
			toast.danger(resolved.message, { action: { label: 'Dismiss' } });
			if (resolved.code === ConnectorErrorCodeDTO.connector_generation_conflict) {
				void detailQuery.refetch();
			}
		}
	};

	return {
		detailQuery,
		detail,
		isUpdating: updateMutation.isLoading,
		isTesting: testMutation.isLoading,
		isRefreshing: refreshMutation.isLoading,
		runUpdate,
		handleTest,
		handleRefresh,
		handleDelete,
	};
}
