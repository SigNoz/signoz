import {
	useMutation,
	useQuery,
	useQueryClient,
	type UseMutationResult,
	type UseQueryResult,
} from 'react-query';
import {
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
	ConnectionDetailDTO,
	ConnectionListResponseDTO,
	CreateConnectionRequestDTO,
	RefreshConnectionResponseDTO,
	TestConnectionRequestDTO,
	TestConnectionResponseDTO,
	UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';

export const CONNECTOR_QUERY_KEYS = {
	all: ['ai-assistant', 'connectors'] as const,
	catalog: () => ['ai-assistant', 'connectors', 'catalog'] as const,
	connectionsRoot: ['ai-assistant', 'connectors', 'connections'] as const,
	connections: (limit = 50) =>
		['ai-assistant', 'connectors', 'connections', limit] as const,
	detail: (connectionId: string) =>
		['ai-assistant', 'connectors', 'detail', connectionId] as const,
};

export const CONNECTOR_UPDATE_MUTATION_KEY = [
	'ai-assistant',
	'connectors',
	'update',
] as const;

export function useConnectorCatalog(
	enabled: boolean,
): UseQueryResult<CatalogListResponseDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.catalog(),
		({ signal }) => listConnectorCatalog(signal),
		{
			enabled,
			retry: false,
			staleTime: 5 * 60 * 1000,
		},
	);
}

export function useConnectorConnections(
	enabled: boolean,
	limit = 50,
): UseQueryResult<ConnectionListResponseDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.connections(limit),
		({ signal }) => listConnectorConnections({ limit }, signal),
		{
			enabled,
			retry: false,
		},
	);
}

export function useConnectorConnectionDetail(
	connectionId: string | null,
	enabled = true,
): UseQueryResult<ConnectionDetailDTO> {
	return useQuery(
		CONNECTOR_QUERY_KEYS.detail(connectionId ?? ''),
		({ signal }) => getConnectorConnection(connectionId ?? '', signal),
		{
			enabled: enabled && Boolean(connectionId),
			retry: false,
		},
	);
}

export interface CreateConnectionVariables {
	body: CreateConnectionRequestDTO;
	idempotencyKey?: string;
}

export function useCreateConnectorConnection(): UseMutationResult<
	ConnectionDetailDTO,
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
	ConnectionDetailDTO,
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
