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

import {
	AIConnectorActionSource,
	AIConnectorEvents,
} from 'pages/Settings/AIConnectors/events';
import { useConnectionChecks } from 'pages/Settings/AIConnectors/hooks/useConnectionChecks';
import {
	useConnectorConnectionDetail,
	useDeleteConnectorConnection,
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
	const { testingId, refreshingId, testConnection, refreshCatalog } =
		useConnectionChecks(AIConnectorActionSource.Detail);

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
			const eventAttributes = {
				...attributes,
				connectorKey: detail.connectorKey,
				connectionId: detail.id,
				action,
			};
			try {
				await updateConnection({
					connectionId: detail.id,
					body,
					configGeneration: detail.configGeneration,
				});
				void logEvent(AIConnectorEvents.Updated, eventAttributes);
				toast.success(successMessage);
				return true;
			} catch (err) {
				const resolved = resolveAssistantError(err, 'Failed to update connector.');
				void logEvent(AIConnectorEvents.UpdateFailed, {
					...eventAttributes,
					errorCode: resolved.code,
				});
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
		if (detail) {
			await testConnection(detail);
		}
	};

	const handleRefresh = async (): Promise<void> => {
		if (detail) {
			await refreshCatalog(detail);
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
		isTesting: testingId !== null,
		isRefreshing: refreshingId !== null,
		runUpdate,
		handleTest,
		handleRefresh,
		handleDelete,
	};
}
