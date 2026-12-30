/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';

import { assistant, streamingState, type Turn, user } from './aiAssistant';

/** The server accepts ten outstanding messages. */
export const MAX_QUEUED = 10;

export const QUEUED_MESSAGES = [
	'Compare with the same hour yesterday.',
	'Where can I monitor k8s pods?',
	'Which service is the slowest?',
	'Show me the error rate.',
	'How can I optimize my SigNoz bill?',
	'Which hosts are low on memory?',
	'List the alerts that fired today.',
	'What changed in the last deploy?',
	'Which endpoints return the most 5xx?',
	'Summarize this for the incident channel.',
] as const;

export const queueReply = (content: string): string =>
	`Here is what I found for "${content}"`;

export interface QueueServer {
	items: Map<string, ThreadInputDTO>;
	/** What the queue has added to the thread since the story opened. */
	turns: Turn[];
	activeExecutionId: string | null;
	/** Starts one message, or returns the run already going. */
	start: (input: ThreadInputDTO) => string;
	/** The oldest queued message runs once nothing else does. */
	startNext: () => void;
	/** Ends the current reply the way Interrupt does: the waiting messages go on hold. */
	stop: () => void;
	/** A new message on an idle thread releases the held ones, which run first. */
	resume: () => void;
	/** Saves the reply of a run; null when that run is no longer the current one. */
	finish: (executionId: string) => Turn | null;
}

/** Runs waiting messages in the order Noz does: one at a time, oldest first. */
export const createQueueServer = (
	inputs: readonly ThreadInputDTO[],
	runningExecutionId: string | null,
): QueueServer => {
	const asked = new Map<string, string>();
	const moveQueue = (from: InputStatusDTO, to: InputStatusDTO): void =>
		server.items.forEach((input, id) => {
			if (input.mode === InputModeDTO.queue && input.status === from) {
				server.items.set(id, { ...input, status: to });
			}
		});
	const server: QueueServer = {
		items: new Map(inputs.map((input) => [input.inputId, input])),
		turns: [],
		activeExecutionId: runningExecutionId,
		start: ({ inputId, content }) => {
			if (server.activeExecutionId) {
				return server.activeExecutionId;
			}
			const executionId = `execution-${inputId}`;
			asked.set(executionId, content);
			server.items.delete(inputId);
			server.items.forEach(({ status }, id) => {
				// A receipt belongs to the run that received it.
				if (status === InputStatusDTO.accepted) {
					server.items.delete(id);
				}
			});
			server.turns.push(user(`message-${inputId}`, content));
			server.activeExecutionId = executionId;
			return executionId;
		},
		startNext: () => {
			const next = [...server.items.values()].find(
				({ mode, status }) =>
					mode === InputModeDTO.queue && status === InputStatusDTO.queued,
			);
			if (next) {
				server.start(next);
			}
		},
		stop: () => {
			if (
				server.activeExecutionId &&
				server.activeExecutionId === runningExecutionId
			) {
				server.turns.push(
					assistant('message-streaming', streamingState().streamingContent),
				);
			}
			server.activeExecutionId = null;
			moveQueue(InputStatusDTO.queued, InputStatusDTO.held);
		},
		resume: () => {
			moveQueue(InputStatusDTO.held, InputStatusDTO.queued);
			server.startNext();
		},
		finish: (executionId) => {
			const content = asked.get(executionId);
			if (!content || server.activeExecutionId !== executionId) {
				return null;
			}
			const reply = assistant(`reply-${executionId}`, queueReply(content));
			server.turns.push(reply);
			server.activeExecutionId = null;
			server.startNext();
			return reply;
		},
	};
	return server;
};
