import { useMemo, useState } from 'react';
import { CircleAlert, Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Skeleton } from '@signozhq/ui/skeleton';
import { toast } from '@signozhq/ui/toast';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { useAppContext } from 'providers/App/App';
import { USER_ROLES } from 'types/roles';

import AIConnectorsHeader from './components/AIConnectorsHeader/AIConnectorsHeader';
import ConnectConnectorDialog from './components/ConnectConnectorDialog/ConnectConnectorDialog';
import ConnectionDetailDrawer from './components/ConnectionDetailDrawer/ConnectionDetailDrawer';
import ConnectionRowCard from './components/ConnectionRowCard/ConnectionRowCard';
import ConnectorCatalogCard from './components/ConnectorCatalogCard/ConnectorCatalogCard';
import RequestConnectorCard from './components/RequestConnectorCard/RequestConnectorCard';
import {
	useConnectorCatalog,
	useConnectorConnections,
	useRefreshConnectorConnection,
	useTestConnectorConnection,
} from './hooks/useConnectors';
import { isConnectorsDisabledError } from './utils';
import styles from './AIConnectors.module.scss';

export default function AIConnectors(): JSX.Element {
	const { user } = useAppContext();
	const isAdmin = user.role === USER_ROLES.ADMIN;
	const isAIAssistantEnabled = useIsAIAssistantEnabled();

	const catalogQuery = useConnectorCatalog(isAIAssistantEnabled);
	const connectionsQuery = useConnectorConnections(isAIAssistantEnabled);
	const testMutation = useTestConnectorConnection();
	const refreshMutation = useRefreshConnectorConnection();

	const [connectEntry, setConnectEntry] = useState<CatalogEntryDTO | null>(null);
	const [selectedConnectionId, setSelectedConnectionId] = useState<
		string | null
	>(null);
	const [testingId, setTestingId] = useState<string | null>(null);
	const [refreshingId, setRefreshingId] = useState<string | null>(null);

	const catalogItems = useMemo(
		() => catalogQuery.data?.items ?? [],
		[catalogQuery.data?.items],
	);
	const connections = useMemo(
		() => connectionsQuery.data?.items ?? [],
		[connectionsQuery.data?.items],
	);

	const catalogByKey = useMemo(() => {
		const map = new Map<string, CatalogEntryDTO>();
		catalogItems.forEach((item) => map.set(item.connectorKey, item));
		return map;
	}, [catalogItems]);

	const connectedCountByKey = useMemo(() => {
		const counts = new Map<string, number>();
		connections.forEach((conn) => {
			counts.set(conn.connectorKey, (counts.get(conn.connectorKey) ?? 0) + 1);
		});
		return counts;
	}, [connections]);

	const handleTestRow = async (connectionId: string): Promise<void> => {
		setTestingId(connectionId);
		try {
			const res = await testMutation.mutateAsync({ connectionId });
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
		} finally {
			setTestingId(null);
		}
	};

	const handleRefreshRow = async (connectionId: string): Promise<void> => {
		setRefreshingId(connectionId);
		try {
			const res = await refreshMutation.mutateAsync(connectionId);
			toast.success(`Catalog refreshed (${res.toolCount} tools)`);
		} catch (err) {
			toast.danger(
				resolveAssistantError(err, 'Failed to refresh connector catalog.').message,
				{ action: { label: 'Dismiss' } },
			);
		} finally {
			setRefreshingId(null);
		}
	};

	const handleCreated = (created: ConnectionDetailDTO): void => {
		setConnectEntry(null);
		setSelectedConnectionId(created.id);
	};

	if (!isAIAssistantEnabled) {
		return (
			<div className={styles.container} data-testid="noz-connectors-settings">
				<AIConnectorsHeader />
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="noz-connectors-assistant-disabled"
				>
					<strong>Noz AI Assistant is not enabled.</strong> Enable the SigNoz AI
					Assistant for this workspace to manage external MCP connectors.
				</Callout>
			</div>
		);
	}

	const connectorsDisabled =
		isConnectorsDisabledError(catalogQuery.error) ||
		isConnectorsDisabledError(connectionsQuery.error);

	if (connectorsDisabled) {
		return (
			<div className={styles.container} data-testid="noz-connectors-settings">
				<AIConnectorsHeader />
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="noz-connectors-feature-disabled"
				>
					<strong>External MCP connectors are disabled.</strong> External connectors
					are currently turned off for this workspace. Contact your workspace
					administrator to enable them.
				</Callout>
			</div>
		);
	}

	const isLoading = catalogQuery.isLoading || connectionsQuery.isLoading;
	const loadError = catalogQuery.error ?? connectionsQuery.error;

	return (
		<div className={styles.container} data-testid="noz-connectors-settings">
			<AIConnectorsHeader />

			{!isAdmin && (
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="noz-connectors-readonly-callout"
				>
					<strong>Read-only access.</strong> Only workspace admins can connect,
					rotate credentials, or change tool approval policies for external
					connectors.
				</Callout>
			)}

			{Boolean(loadError) && (
				<Callout
					color="danger"
					size="sm"
					icon={<CircleAlert />}
					testId="noz-connectors-error-callout"
				>
					<strong>Unable to load connectors:</strong>{' '}
					{
						resolveAssistantError(
							loadError,
							'Failed to load external MCP connectors.',
						).message
					}
				</Callout>
			)}

			{isLoading ? (
				<div className={styles.skeletonStack} data-testid="noz-connectors-loading">
					<Skeleton active paragraph={{ rows: 3 }} />
					<Skeleton active paragraph={{ rows: 3 }} />
				</div>
			) : (
				<>
					<section className={styles.section}>
						<div className={styles.sectionHeader}>
							<h2 className={styles.sectionTitle}>Connected</h2>
							<span className={styles.sectionCount}>{connections.length}</span>
						</div>

						{connections.length === 0 ? (
							<div className={styles.emptyCard} data-testid="noz-connectors-empty">
								{`No external MCP connectors are configured for this organisation yet. ${
									isAdmin
										? 'Select a provider below to connect one.'
										: 'Ask a workspace admin to connect one.'
								}`}
							</div>
						) : (
							<div className={styles.connectionList}>
								{connections.map((conn) => (
									<ConnectionRowCard
										key={conn.id}
										connection={conn}
										catalogEntry={catalogByKey.get(conn.connectorKey)}
										isAdmin={isAdmin}
										isTesting={testingId === conn.id}
										isRefreshing={refreshingId === conn.id}
										onManage={setSelectedConnectionId}
										onTest={(id): void => {
											void handleTestRow(id);
										}}
										onRefresh={(id): void => {
											void handleRefreshRow(id);
										}}
									/>
								))}
							</div>
						)}
					</section>

					<section className={styles.section}>
						<div className={styles.sectionHeader}>
							<h2 className={styles.sectionTitle}>Available connectors</h2>
							<span className={styles.sectionCount}>{catalogItems.length}</span>
						</div>

						<div className={styles.catalogGrid}>
							{catalogItems.map((entry) => (
								<ConnectorCatalogCard
									key={entry.connectorKey}
									entry={entry}
									isAdmin={isAdmin}
									connectedCount={connectedCountByKey.get(entry.connectorKey) ?? 0}
									onConnect={setConnectEntry}
								/>
							))}
							<RequestConnectorCard />
						</div>
					</section>
				</>
			)}

			<ConnectConnectorDialog
				entry={connectEntry}
				onClose={(): void => setConnectEntry(null)}
				onCreated={handleCreated}
			/>

			<ConnectionDetailDrawer
				connectionId={selectedConnectionId}
				catalogByKey={catalogByKey}
				isAdmin={isAdmin}
				onClose={(): void => setSelectedConnectionId(null)}
			/>
		</div>
	);
}
