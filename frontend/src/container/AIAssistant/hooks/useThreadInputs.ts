import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import type { MessageContext } from 'api/ai-assistant/chat';
import {
	getThreadInputs,
	updateThreadInput,
} from 'api/ai-assistant/threadInputs';
import type {
	CreateThreadInput,
	ThreadInput,
	ThreadInputAction,
	ThreadInputMode,
	ThreadInputsResponse,
} from 'api/ai-assistant/threadInputs.types';
import { isAxiosError } from 'axios';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import isEqual from 'lodash-es/isEqual';
import { v4 as uuidv4 } from 'uuid';

import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { resolveAssistantError } from '../utils/resolveAssistantError';

interface ThreadInputs {
	items: ThreadInput[];
	canSubmit: boolean;
	canSteer: boolean;
	isSaving: boolean;
	error: string | null;
	submit: (
		mode: ThreadInputMode,
		content: string,
		contexts?: MessageContext[],
	) => Promise<boolean>;
	edit: (input: ThreadInput, content: string) => Promise<boolean>;
	remove: (input: ThreadInput) => Promise<boolean>;
	send: (input: ThreadInput) => Promise<boolean>;
}

const inputsKey = REACT_QUERY_KEY.AI_ASSISTANT_THREAD_INPUTS;

function inputError(error: unknown): string {
	if (isAxiosError<{ error?: { code?: string } }>(error)) {
		const code = error.response?.data?.error?.code;
		if (code === 'input_limit') {
			return 'The queue is full. Remove a pending message to add another.';
		}
		if (code === 'steering_disabled') {
			return 'Steering is unavailable. Queue a follow-up instead.';
		}
		if (code === 'input_conflict' || code === 'input_not_found') {
			return 'The conversation changed. Review the latest messages and try again.';
		}
	}
	return resolveAssistantError(error, 'Could not update the message. Try again.')
		.message;
}

export function useThreadInputs(
	conversationId: string,
	disabled = false,
): ThreadInputs {
	const threadId = useAIAssistantStore(
		(s) => s.conversations[conversationId]?.threadId,
	);
	const isStreaming = useAIAssistantStore(
		(s) => s.streams[conversationId]?.isStreaming ?? false,
	);
	const executionId = useAIAssistantStore(
		(s) => s.streams[conversationId]?.executionId,
	);
	const paused = useAIAssistantStore((s) =>
		Boolean(
			s.streams[conversationId]?.pendingApproval ||
			s.streams[conversationId]?.pendingClarification,
		),
	);
	const inputEvent = useAIAssistantStore(
		(s) => s.streams[conversationId]?.inputStatusEventId,
	);
	const loadThread = useAIAssistantStore((s) => s.loadThread);
	const queryClient = useQueryClient();
	const lastExecution = useRef<string>();
	useEffect(() => {
		if (executionId) {
			lastExecution.current = executionId;
		}
	}, [executionId]);

	const enabled = Boolean(threadId) && (!isStreaming || Boolean(executionId));
	const { data, isSuccess } = useQuery(
		[inputsKey, threadId],
		({ signal }) => getThreadInputs(threadId ?? '', signal),
		{
			enabled,
			cacheTime: 0,
			retry: false,
			refetchOnWindowFocus: true,
			refetchInterval: (response) =>
				!paused &&
				response?.items.some(
					(item) =>
						item.status === 'sending' || (!isStreaming && item.status === 'queued'),
				)
					? 3000
					: false,
			onSuccess: ({ activeExecutionId }) => {
				// The final SSE event may have been missed. Never rejoin the run we just stopped.
				if (
					threadId &&
					!isStreaming &&
					!paused &&
					activeExecutionId &&
					activeExecutionId !== lastExecution.current
				) {
					lastExecution.current = activeExecutionId;
					void loadThread(threadId, { background: true });
				}
			},
		},
	);
	const refresh = useCallback(
		async (target: string): Promise<void> => {
			// A replayed status may predate an edit. Discard older reads before asking for the latest revision.
			const key = [inputsKey, target];
			await queryClient.cancelQueries(key);
			await queryClient.invalidateQueries(key);
		},
		[queryClient],
	);
	const cursor = useRef({ threadId, enabled, executionId, inputEvent, paused });
	useEffect(() => {
		const before = cursor.current;
		cursor.current = { threadId, enabled, executionId, inputEvent, paused };
		if (!threadId || before.threadId !== threadId) {
			return;
		}
		if (!enabled) {
			// Otherwise the next run can reuse a pending read from when the thread was idle.
			void queryClient.cancelQueries([inputsKey, threadId]);
			return;
		}
		if (
			!before.enabled ||
			(before.executionId === executionId &&
				before.inputEvent === inputEvent &&
				before.paused === paused)
		) {
			return;
		}
		void refresh(threadId);
	}, [threadId, enabled, executionId, inputEvent, paused, queryClient, refresh]);

	const { mutateAsync, isLoading, variables, error } = useMutation(
		async (request: Parameters<typeof updateThreadInput>[0]): Promise<void> => {
			const { threadId: target, change } = request;
			try {
				await updateThreadInput(request);
			} catch (err) {
				await refresh(target);
				const snapshot = queryClient.getQueryData<ThreadInputsResponse>([
					inputsKey,
					target,
				]);
				if (
					change.action === 'create' &&
					snapshot?.items.some((item) => item.inputId === change.input.inputId)
				) {
					return;
				}
				throw err;
			}
			if (change.action === 'send') {
				void loadThread(target, { background: true });
			}
			await refresh(target);
		},
	);
	const saving = useRef(new Set<string>());
	const save = useCallback(
		async (change: ThreadInputAction): Promise<boolean> => {
			if (!threadId || saving.current.has(threadId)) {
				return false;
			}
			saving.current.add(threadId);
			try {
				await mutateAsync({ threadId, change });
				return true;
			} catch {
				return false;
			} finally {
				saving.current.delete(threadId);
			}
		},
		[mutateAsync, threadId],
	);

	const canSubmit = Boolean(
		isSuccess &&
		isStreaming &&
		executionId &&
		data?.activeExecutionId === executionId,
	);
	const canSteer = canSubmit && data?.steeringEnabled === true;
	const previous = useRef<CreateThreadInput>();
	const submit = useCallback(
		async (
			mode: ThreadInputMode,
			content: string,
			contexts?: MessageContext[],
		): Promise<boolean> => {
			if (
				!canSubmit ||
				!executionId ||
				!threadId ||
				saving.current.has(threadId) ||
				!content.trim() ||
				(mode === 'steer' && !canSteer)
			) {
				return false;
			}
			const input = {
				executionId,
				mode,
				content: content.trim(),
				...(mode === 'queue' && contexts?.length ? { contexts } : {}),
			};
			// The server may have saved the draft even if its response never arrived.
			const retry = previous.current;
			const inputId =
				retry && isEqual(retry, { ...input, inputId: retry.inputId })
					? retry.inputId
					: uuidv4();
			const request = { ...input, inputId };
			previous.current = request;
			const saved = await save({ action: 'create', input: request });
			if (saved && previous.current === request) {
				previous.current = undefined;
			}
			return saved;
		},
		[canSteer, canSubmit, executionId, save, threadId],
	);
	const connectComposer = useAIAssistantStore((s) => s.connectComposer);
	const isSaving = isLoading && variables?.threadId === threadId;
	useEffect(() => {
		if (disabled || !canSubmit || isSaving) {
			return undefined;
		}
		return connectComposer(conversationId, (text) => submit('queue', text));
	}, [disabled, canSubmit, isSaving, connectComposer, conversationId, submit]);

	const edit = useCallback(
		(input: ThreadInput, content: string) =>
			save({ action: 'edit', input, content: content.trim() }),
		[save],
	);
	const remove = useCallback(
		(input: ThreadInput) => save({ action: 'remove', input }),
		[save],
	);
	const send = useCallback(
		(input: ThreadInput) => save({ action: 'send', input }),
		[save],
	);

	return {
		items: data?.items ?? [],
		canSubmit,
		canSteer,
		isSaving,
		error: error && variables?.threadId === threadId ? inputError(error) : null,
		submit,
		edit,
		remove,
		send,
	};
}
