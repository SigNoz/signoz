import type { InputStatusDTO } from '@signozhq/noz-client';

/** A null label keeps the input out of the list. */
export const STATUS_LABELS: Record<InputStatusDTO, string | null> = {
	queued: 'Queued',
	sending: 'Sending…',
	ignored: 'Ignored',
	failed: 'Failed',
	held: 'On hold',
	accepted: null,
	dismissed: null,
	canceled: null,
	started: null,
};

/** How many bubbles the closed stack shows. Matches the `nth-last-child` rules in the styles. */
export const CLOSED_STACK_SIZE = 3;

export const SAVING_TOOLTIP = 'Saving…';
