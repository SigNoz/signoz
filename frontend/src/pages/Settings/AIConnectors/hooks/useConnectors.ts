import {
	useMutation,
	useQuery,
	useQueryClient,
	type UseMutationResult,
	type UseQueryResult,
} from '@tanstack/react-query';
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
	ConnectionDetailDTO,
	ConnectionListResponseDTO,
	CreateConnectionRequestDTO,
	RefreshConnectionResponseDTO,
	TestConnectionRequestDTO,
	TestConnectionResponseDTO,
	UpdateConnectionRequestDTO,
} from 'api/ai-assistant/connectors.types';
import { reportAssistantError } from 'container/AIAssistant/utils/reportAssistantError';
import { useQueryCallbacks } from 'hooks/useQueryCallbacks';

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
	const query = useQuery({
		queryKey: CONNECTOR_QUERY_KEYS.catalog(),
		queryFn: ({ signal }) => listConnectorCatalog(signal),
		retry: false,
		staleTime: 5 * 60 * 1000,
	});

	useQueryCallbacks(query, {
		onError: (err) => reportAssistantError('listConnectorCatalog', err),
	});

	return query;
}

export function useConnectorConnections(): UseQueryResult<ConnectionListResponseDTO> {
	const query = useQuery({
		queryKey: CONNECTOR_QUERY_KEYS.connections(),
		queryFn: ({ signal }) => listConnectorConnections(signal),
		retry: false,
	});

	useQueryCallbacks(query, {
		onError: (err) => reportAssistantError('listConnectorConnections', err),
	});

	return query;
}

export function useConnectorConnectionDetail(
	connectionId: string | null,
): UseQueryResult<ConnectionDetailDTO> {
	const query = useQuery({
		queryKey: CONNECTOR_QUERY_KEYS.detail(connectionId),

		queryFn: ({ signal }) =>
			connectionId
				? getConnectorConnection(connectionId, signal)
				: Promise.reject(new Error('No connection selected')),
		enabled: Boolean(connectionId),
		retry: false,
	});

	useQueryCallbacks(query, {
		onError: (err) => reportAssistantError('getConnectorConnection', err),
	});

	return query;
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
	return useMutation({
		mutationFn: ({ body, idempotencyKey }: CreateConnectionVariables) =>
			createConnectorConnection(body, idempotencyKey),

		onError: (err) => reportAssistantError('createConnectorConnection', err),

		onSuccess: (created) => {
			queryClient.setQueryData(CONNECTOR_QUERY_KEYS.detail(created.id), created);
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.connectionsRoot,
			});
		},
	});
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
	return useMutation({
		mutationKey: CONNECTOR_UPDATE_MUTATION_KEY,
		mutationFn: ({
			connectionId,
			body,
			configGeneration,
		}: UpdateConnectionVariables) =>
			updateConnectorConnection(connectionId, body, configGeneration),

		onError: (err) => reportAssistantError('updateConnectorConnection', err),

		onSuccess: (updated) => {
			queryClient.setQueryData(CONNECTOR_QUERY_KEYS.detail(updated.id), updated);
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.connectionsRoot,
			});
		},
	});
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
	return useMutation({
		mutationFn: ({ connectionId, configGeneration }: DeleteConnectionVariables) =>
			deleteConnectorConnection(connectionId, configGeneration),

		onError: (err) => reportAssistantError('deleteConnectorConnection', err),

		onSuccess: (_, variables) => {
			queryClient.removeQueries({
				queryKey: CONNECTOR_QUERY_KEYS.detail(variables.connectionId),
			});
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.connectionsRoot,
			});
		},
	});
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
	return useMutation({
		mutationFn: ({ connectionId, body }: TestConnectionVariables) =>
			testConnectorConnection(connectionId, body),

		onError: (err) => reportAssistantError('testConnectorConnection', err),

		onSuccess: (_, variables) => {
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.detail(variables.connectionId),
			});
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.connectionsRoot,
			});
		},
	});
}

export function useRefreshConnectorConnection(): UseMutationResult<
	RefreshConnectionResponseDTO,
	unknown,
	string
> {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (connectionId: string) =>
			refreshConnectorConnection(connectionId),
		onError: (err) => reportAssistantError('refreshConnectorConnection', err),

		onSuccess: (_, connectionId) => {
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.detail(connectionId),
			});
			void queryClient.invalidateQueries({
				queryKey: CONNECTOR_QUERY_KEYS.connectionsRoot,
			});
		},
	});
}
