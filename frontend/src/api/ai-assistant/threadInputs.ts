import type {
	CreateMessageResponseDTO,
	ThreadInputDTO,
	ThreadInputsDTO,
} from '@signozhq/noz-client';
import { AIAssistantInstance } from 'api/AIAPIInstance';
import type { ThreadInputAction } from 'container/AIAssistant/types';

export async function getThreadInputs(
	threadId: string,
	signal?: AbortSignal,
): Promise<ThreadInputsDTO> {
	const response = await AIAssistantInstance.get<ThreadInputsDTO>(
		`/threads/${threadId}/inputs`,
		{ signal },
	);
	return response.data;
}

export async function updateThreadInput({
	threadId,
	change,
}: {
	threadId: string;
	change: ThreadInputAction;
}): Promise<ThreadInputDTO | CreateMessageResponseDTO> {
	const collection = `/threads/${threadId}/inputs`;
	if (change.action === 'create') {
		const response = await AIAssistantInstance.post<ThreadInputDTO>(
			collection,
			change.input,
		);
		return response.data;
	}
	const { inputId, revision } = change.input;
	const url = `${collection}/${inputId}`;
	if (change.action === 'edit') {
		const response = await AIAssistantInstance.patch<ThreadInputDTO>(url, {
			content: change.content,
			revision,
		});
		return response.data;
	}
	if (change.action === 'remove') {
		const response = await AIAssistantInstance.delete<ThreadInputDTO>(url, {
			params: { revision },
		});
		return response.data;
	}
	const response = await AIAssistantInstance.post<CreateMessageResponseDTO>(
		`${url}/send`,
		{ revision },
	);
	return response.data;
}
