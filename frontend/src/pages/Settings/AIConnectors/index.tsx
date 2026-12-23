import { useMemo, useState } from 'react';
import { CircleAlert, Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Skeleton } from '@signozhq/ui/skeleton';
import { toast } from '@signozhq/ui/toast';
import { Typography } from '@signozhq/ui/typography';
import type {
	CatalogEntryDTO,
	ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';
import { useAppContext } from 'providers/App/App';
import { USER_ROLES } from 'types/roles';

import AIConnectorsHeader from './components/AIConnectorsHeader/AIConnectorsHeader';
import AIConnectorsSectionHeader from './components/AIConnectorsSectionHeader/AIConnectorsSectionHeader';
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
import { useConnectorsPageViewEvent } from './hooks/useConnectorsPageViewEvent';
import { useSelectedConnection } from './hooks/useSelectedConnection';
import { isConnectorsDisabledError } from './utils';
import styles from './AIConnectors.module.scss';

export default function AIConnectors(): JSX.Element {
	const { user } = useAppContext();
	const isAdmin = user.role === USER_ROLES.ADMIN;

	const catalogQuery = useConnectorCatalog();
	const connectionsQuery = useConnectorConnections();
	const testMutation = useTestConnectorConnection();
	const refreshMutation = useRefreshConnectorConnection();

	const [connectEntry, setConnectEntry] = useState<CatalogEntryDTO | null>(null);
	const { connectionId, openConnection, closeConnection } =
		useSelectedConnection();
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
		openConnection(created.id);
	};

	const connectorsDisabled =
		isConnectorsDisabledError(catalogQuery.error) ||
		isConnectorsDisabledError(connectionsQuery.error);

	useConnectorsPageViewEvent({
		isFetching: catalogQuery.isFetching || connectionsQuery.isFetching,
		role: user.role,
		connectionCount: connectionsQuery.data?.items.length,
		connectorsDisabled,
	});

	if (connectorsDisabled) {
		return (
			<div className={styles.container} data-testid="ai-connectors-settings">
				<AIConnectorsHeader />
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="ai-connectors-feature-disabled"
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						External MCP connectors are disabled.
					</Typography>{' '}
					External connectors are currently turned off for this workspace. Contact
					your workspace administrator to enable them.
				</Callout>
			</div>
		);
	}

	const isLoading = catalogQuery.isLoading || connectionsQuery.isLoading;
	const loadError = catalogQuery.error ?? connectionsQuery.error;

	return (
		<div className={styles.container} data-testid="ai-connectors-settings">
			<AIConnectorsHeader />

			{!isAdmin && (
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="ai-connectors-readonly-callout"
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Read-only access.
					</Typography>{' '}
					Only workspace admins can connect, rotate credentials, or change tool
					approval policies for external connectors.
				</Callout>
			)}

			{Boolean(loadError) && (
				<Callout
					color="danger"
					size="sm"
					icon={<CircleAlert />}
					testId="ai-connectors-error-callout"
				>
					<Typography
						as="span"
						variant="paragraph"
						size="base"
						weight="bold"
						color="inherit"
						textOverflow="wrap"
					>
						Unable to load connectors:
					</Typography>{' '}
					{
						resolveAssistantError(
							loadError,
							'Failed to load external MCP connectors.',
						).message
					}
				</Callout>
			)}

			{isLoading ? (
				<div className={styles.skeletonStack} data-testid="ai-connectors-loading">
					<Skeleton active paragraph={{ rows: 3 }} />
					<Skeleton active paragraph={{ rows: 3 }} />
				</div>
			) : (
				<>
					<section className={styles.section}>
						<AIConnectorsSectionHeader title="Connected" count={connections.length} />

						{connections.length === 0 ? (
							<div className={styles.emptyCard} data-testid="ai-connectors-empty">
								<Typography
									as="p"
									variant="paragraph"
									size="base"
									weight="regular"
									color="secondary"
									textOverflow="wrap"
								>
									{`No external MCP connectors are configured for this organisation yet. ${
										isAdmin
											? 'Select a provider below to connect one.'
											: 'Ask a workspace admin to connect one.'
									}`}
								</Typography>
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
										onManage={openConnection}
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
						<AIConnectorsSectionHeader
							title="Available connectors"
							count={catalogItems.length}
						/>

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

			{connectEntry && (
				<ConnectConnectorDialog
					key={connectEntry.connectorKey}
					entry={connectEntry}
					onClose={(): void => setConnectEntry(null)}
					onCreated={handleCreated}
				/>
			)}

			<ConnectionDetailDrawer
				connectionId={connectionId}
				catalogByKey={catalogByKey}
				isAdmin={isAdmin}
				onClose={closeConnection}
			/>
		</div>
	);
}
