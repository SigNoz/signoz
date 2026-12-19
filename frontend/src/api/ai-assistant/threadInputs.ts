import type { CreateMessageResponseDTO } from '@signozhq/noz-client';
import { AIAssistantInstance } from 'api/AIAPIInstance';

import type {
	ThreadInput,
	ThreadInputAction,
	ThreadInputsResponse,
} from './threadInputs.types';

export async function getThreadInputs(
	threadId: string,
	signal?: AbortSignal,
): Promise<ThreadInputsResponse> {
	const response = await AIAssistantInstance.get<ThreadInputsResponse>(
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
}): Promise<ThreadInput | CreateMessageResponseDTO> {
	const collection = `/threads/${threadId}/inputs`;
	if (change.action === 'create') {
		const response = await AIAssistantInstance.post<ThreadInput>(
			collection,
			change.input,
		);
		return response.data;
	}
	const { inputId, revision } = change.input;
	const url = `${collection}/${inputId}`;
	if (change.action === 'edit') {
		const response = await AIAssistantInstance.patch<ThreadInput>(url, {
			content: change.content,
			revision,
		});
		return response.data;
	}
	if (change.action === 'remove') {
		const response = await AIAssistantInstance.delete<ThreadInput>(url, {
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
