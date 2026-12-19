import type { MessageContext } from './messageContext.types';

// The released noz-client predates the thread input endpoints.
export type ThreadInputMode = 'queue' | 'steer';
export type ThreadInputStatus =
	| 'queued'
	| 'sending'
	| 'accepted'
	| 'ignored'
	| 'failed'
	| 'held'
	| 'canceled'
	| 'started';

export interface ThreadInput {
	inputId: string;
	executionId: string;
	mode: ThreadInputMode;
	status: ThreadInputStatus;
	content: string;
	revision: number;
}

export interface ThreadInputsResponse {
	items: ThreadInput[];
	activeExecutionId: string | null;
	steeringEnabled: boolean;
}

export type CreateThreadInput = Pick<
	ThreadInput,
	'inputId' | 'executionId' | 'mode' | 'content'
> & { contexts?: MessageContext[] };

export type ThreadInputAction =
	| { action: 'create'; input: CreateThreadInput }
	| { action: 'edit'; input: ThreadInput; content: string }
	| { action: 'remove' | 'send'; input: ThreadInput };
