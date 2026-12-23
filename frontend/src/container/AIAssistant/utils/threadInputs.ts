import { isAxiosError } from 'axios';

import type { BuildMessageContext } from '../types';

import { resolveAssistantError } from './resolveAssistantError';

export const mentionsOnly: BuildMessageContext = (mentions) =>
	mentions?.length ? { mentions } : undefined;

export function inputError(error: unknown): string {
	if (isAxiosError<{ error?: { code?: string } }>(error)) {
		const code = error.response?.data?.error?.code;
		if (code === 'input_limit') {
			return 'The queue is full. Remove a pending message to add another.';
		}
		if (code === 'input_conflict' || code === 'input_not_found') {
			return 'The conversation changed. Review the latest messages and try again.';
		}
	}
	return resolveAssistantError(error, 'Could not update the message. Try again.')
		.message;
}
