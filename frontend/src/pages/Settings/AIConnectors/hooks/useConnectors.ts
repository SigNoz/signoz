import {
	useMutation,
	useQuery,
	useQueryClient,
	type UseMutationResult,
	type UseQueryResult,
} from 'react-query';
import {
	CONNECTIONS_PAGE_LIMIT,
	createConnectorConnection,
	deleteConnectorConnection,
	getConnectorConnection,
	listConnectorCatalog,
	listConnectorConnections,
	refreshConnectorConnection,
	testConnectorConnection,
	updateConnectorConnection,
} from 'api/ai-assistant/connectors';
import type {
	CatalogListResponseDTO,
	ConnectionDetailResponseDTO,
	ConnectionListResponseDTO,
	CreateConnectionRequestDTO,
	RefreshConnectionResponseDTO,
	TestConnectionRequestDTO,
	TestConnectionResponseDTO,
	UpdateConnectionRequestDTO,
} from '@signozhq/noz-client';

export const CONNECTOR_QUERY_KEYS = {
	all: ['ai-assistant', 'connectors'] as const,
	catalog: () => ['ai-assistant', 'connectors', 'catalog'] as const,
	connectionsRoot: ['ai-assistant', 'connectors', 'connections'] as const,
	connections: () =>
		[
			'ai-assistant',
			'connectors',
			'connections',
			CONNECTIONS_PAGE_LIMIT,
		] as const,
	detail: (connectionId: string | null) =>
		['ai-assistant', 'connectors', 'detail', connectionId] as const,
};

export const CONNECTOR_UPDATE_MUTATION_KEY = [
	'ai-assistant',
	'connectors',
	'update',
] as const;

export function useConnectorCatalog(): UseQueryResult<CatalogListResponseDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.catalog(),
		({ signal }) => listConnectorCatalog(signal),
		{
			retry: false,
			staleTime: 5 * 60 * 1000,
		},
	);
}

export function useConnectorConnections(): UseQueryResult<ConnectionListResponseDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.connections(),
		({ signal }) => listConnectorConnections(signal),
		{ retry: false },
	);
}

export function useConnectorConnectionDetail(
	connectionId: string | null,
): UseQueryResult<ConnectionDetailResponseDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.detail(connectionId),
		({ signal }) =>
			connectionId
				? getConnectorConnection(connectionId, signal)
				: Promise.reject(new Error('No connection selected')),
		{ enabled: Boolean(connectionId), retry: false },
	);
}

export interface CreateConnectionVariables {
	body: CreateConnectionRequestDTO;
	idempotencyKey?: string;
}

export function useCreateConnectorConnection(): UseMutationResult<
	ConnectionDetailResponseDTO,
	unknown,
	CreateConnectionVariables
> {
	const queryClient = useQueryClient();
	return useMutation(
		({ body, idempotencyKey }: CreateConnectionVariables) =>
			createConnectorConnection(body, idempotencyKey),
		{
			onSuccess: (created) => {
				queryClient.setQueryData(CONNECTOR_QUERY_KEYS.detail(created.id), created);
				void queryClient.invalidateQueries(CONNECTOR_QUERY_KEYS.connectionsRoot);
			},
		},
	);
}

export interface UpdateConnectionVariables {
	connectionId: string;
	body: UpdateConnectionRequestDTO;
	configGeneration: number;
}

export function useUpdateConnectorConnection(): UseMutationResult<
	ConnectionDetailResponseDTO,
	unknown,
	UpdateConnectionVariables
> {
	const queryClient = useQueryClient();
	return useMutation(
		({ connectionId, body, configGeneration }: UpdateConnectionVariables) =>
			updateConnectorConnection(connectionId, body, configGeneration),
		{
			mutationKey: CONNECTOR_UPDATE_MUTATION_KEY,
			onSuccess: (updated) => {
				queryClient.setQueryData(CONNECTOR_QUERY_KEYS.detail(updated.id), updated);
				void queryClient.invalidateQueries(CONNECTOR_QUERY_KEYS.connectionsRoot);
			},
		},
	);
}

export interface DeleteConnectionVariables {
	connectionId: string;
	configGeneration: number;
}

export function useDeleteConnectorConnection(): UseMutationResult<
	void,
	unknown,
	DeleteConnectionVariables
> {
	const queryClient = useQueryClient();
	return useMutation(
		({ connectionId, configGeneration }: DeleteConnectionVariables) =>
			deleteConnectorConnection(connectionId, configGeneration),
		{
			onSuccess: (_, variables) => {
				queryClient.removeQueries(
					CONNECTOR_QUERY_KEYS.detail(variables.connectionId),
				);
				void queryClient.invalidateQueries(CONNECTOR_QUERY_KEYS.connectionsRoot);
			},
		},
	);
}

export interface TestConnectionVariables {
	connectionId: string;
	body?: TestConnectionRequestDTO;
}

export function useTestConnectorConnection(): UseMutationResult<
	TestConnectionResponseDTO,
	unknown,
	TestConnectionVariables
> {
	const queryClient = useQueryClient();
	return useMutation(
		({ connectionId, body }: TestConnectionVariables) =>
			testConnectorConnection(connectionId, body),
		{
			onSuccess: (_, variables) => {
				void queryClient.invalidateQueries(
					CONNECTOR_QUERY_KEYS.detail(variables.connectionId),
				);
				void queryClient.invalidateQueries(CONNECTOR_QUERY_KEYS.connectionsRoot);
			},
		},
	);
}

export function useRefreshConnectorConnection(): UseMutationResult<
	RefreshConnectionResponseDTO,
	unknown,
	string
> {
	const queryClient = useQueryClient();
	return useMutation(
		(connectionId: string) => refreshConnectorConnection(connectionId),
		{
			onSuccess: (_, connectionId) => {
				void queryClient.invalidateQueries(
					CONNECTOR_QUERY_KEYS.detail(connectionId),
				);
				void queryClient.invalidateQueries(CONNECTOR_QUERY_KEYS.connectionsRoot);
			},
		},
	);
}
