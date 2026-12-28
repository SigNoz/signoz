/** Stream status while a cancel request is in flight. */
export const STREAM_STOPPING = 'stopping';

/** How long an idle chat watches for the server to start the next waiting message. */
export const NEXT_MESSAGE_WAIT_MS = 15000;

export const MAX_MESSAGE_LENGTH = 20000;

/** Why a message cannot be sent, shown on the composer and on suggested replies. */
export const LOADING_THREAD_TOOLTIP = 'Wait for the conversation to load';
export const PENDING_APPROVAL_TOOLTIP =
	'Approve or reject the pending action first';
export const PENDING_CLARIFICATION_TOOLTIP =
	'Answer the pending question first';
export const SAVING_TOOLTIP = 'Saving…';
export const EMPTY_MESSAGE_TOOLTIP = 'Type a message first';
export const FINISH_EDIT_TOOLTIP = 'Finish editing the message first';
export const QUEUE_UNAVAILABLE_TOOLTIP = 'Noz can’t queue this message yet';
