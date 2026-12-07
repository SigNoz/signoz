import { AIAssistantInstance } from '../AIAPIInstance';
import type {
	CatalogListResponseDTO,
	ConnectionDetailDTO,
	ConnectionListResponseDTO,
	CreateConnectionRequestDTO,
	RefreshConnectionResponseDTO,
	TestConnectionRequestDTO,
	TestConnectionResponseDTO,
	UpdateConnectionRequestDTO,
} from './connectors.types';

export async function listConnectorCatalog(
	signal?: AbortSignal,
): Promise<CatalogListResponseDTO> {
	const response = await AIAssistantInstance.get<CatalogListResponseDTO>(
		'/connectors/catalog',
		{ signal },
	);
	return response.data;
}

export async function listConnectorConnections(
	params: { limit?: number; cursor?: string | null } = {},
	signal?: AbortSignal,
): Promise<ConnectionListResponseDTO> {
	const response = await AIAssistantInstance.get<ConnectionListResponseDTO>(
		'/connectors/connections',
		{
			params: {
				limit: params.limit ?? 50,
				...(params.cursor ? { cursor: params.cursor } : {}),
			},
			signal,
		},
	);
	return response.data;
}

export async function getConnectorConnection(
	connectionId: string,
	signal?: AbortSignal,
): Promise<ConnectionDetailDTO> {
	const response = await AIAssistantInstance.get<ConnectionDetailDTO>(
		`/connectors/connections/${connectionId}`,
		{ signal },
	);
	return response.data;
}

export async function createConnectorConnection(
	body: CreateConnectionRequestDTO,
	idempotencyKey?: string,
): Promise<ConnectionDetailDTO> {
	const response = await AIAssistantInstance.post<ConnectionDetailDTO>(
		'/connectors/connections',
		body,
		{
			headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
		},
	);
	return response.data;
}

export async function updateConnectorConnection(
	connectionId: string,
	body: UpdateConnectionRequestDTO,
	configGeneration: number,
): Promise<ConnectionDetailDTO> {
	const response = await AIAssistantInstance.patch<ConnectionDetailDTO>(
		`/connectors/connections/${connectionId}`,
		body,
		{
			headers: { 'If-Match': `"${configGeneration}"` },
		},
	);
	return response.data;
}

export async function deleteConnectorConnection(
	connectionId: string,
	configGeneration: number,
): Promise<void> {
	await AIAssistantInstance.delete(`/connectors/connections/${connectionId}`, {
		headers: { 'If-Match': `"${configGeneration}"` },
	});
}

export async function testConnectorConnection(
	connectionId: string,
	body?: TestConnectionRequestDTO,
): Promise<TestConnectionResponseDTO> {
	const response = await AIAssistantInstance.post<TestConnectionResponseDTO>(
		`/connectors/connections/${connectionId}/test`,
		body ?? null,
	);
	return response.data;
}

export async function refreshConnectorConnection(
	connectionId: string,
): Promise<RefreshConnectionResponseDTO> {
	const response = await AIAssistantInstance.post<RefreshConnectionResponseDTO>(
		`/connectors/connections/${connectionId}/refresh`,
	);
	return response.data;
}
