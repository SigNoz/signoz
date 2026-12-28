import {
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import { isAxiosError } from 'axios';

import type { BuildMessageContext } from '../types';

import { resolveAssistantError } from './resolveAssistantError';

export const mentionsOnly: BuildMessageContext = (mentions) =>
	mentions?.length ? { mentions } : undefined;

/** A follow-up that still has to run, so a newer message goes behind it. */
export const isWaiting = ({ mode, status }: ThreadInputDTO): boolean =>
	mode === InputModeDTO.queue &&
	(status === InputStatusDTO.queued || status === InputStatusDTO.held);

/** Ended without reaching Noz, so the user can send it again. */
export const isUnsent = ({ status }: ThreadInputDTO): boolean =>
	status === InputStatusDTO.held ||
	status === InputStatusDTO.failed ||
	status === InputStatusDTO.ignored;

export const isEditable = (input: ThreadInputDTO): boolean =>
	input.status === InputStatusDTO.queued || isUnsent(input);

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
