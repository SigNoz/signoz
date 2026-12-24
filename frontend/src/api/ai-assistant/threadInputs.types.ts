import type {
	ManualReferenceDTO,
	MessageContextV2DTO,
	MessageTimeContextDTO,
} from '@signozhq/noz-client';

// The released noz-client predates the thread input endpoints.
export type ThreadInputMode = 'queue' | 'steer';
export type ThreadInputStatus =
	| 'queued'
	| 'sending'
	| 'accepted'
	| 'dismissed'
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
	mentions?: ManualReferenceDTO[];
	revision: number;
}

export interface ThreadInputsResponse {
	items: ThreadInput[];
	activeExecutionId: string | null;
}

export type CreateThreadInput = Pick<
	ThreadInput,
	'inputId' | 'executionId' | 'mode' | 'content'
> & { context?: MessageContextV2DTO; timeContext: MessageTimeContextDTO };

export type ThreadInputAction =
	| { action: 'create'; input: CreateThreadInput }
	| { action: 'edit'; input: ThreadInput; content: string }
	| { action: 'remove' | 'send'; input: ThreadInput };
