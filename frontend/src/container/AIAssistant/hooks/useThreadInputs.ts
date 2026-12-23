import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import { ErrorCodeDTO, type ManualReferenceDTO } from '@signozhq/noz-client';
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
import { useTimezone } from 'providers/Timezone';
import { v4 as uuidv4 } from 'uuid';

import { useAIAssistantStore } from '../store/useAIAssistantStore';
import type { BuildMessageContext, UseThreadInputsReturn } from '../types';
import { inputError, mentionsOnly } from '../utils/threadInputs';

const inputsKey = REACT_QUERY_KEY.AI_ASSISTANT_THREAD_INPUTS;

export function useThreadInputs(
	conversationId: string,
	disabled = false,
	buildContext: BuildMessageContext = mentionsOnly,
): UseThreadInputsReturn {
	const { timezone } = useTimezone();
	const threadId = useAIAssistantStore(
		(s) => s.conversations[conversationId]?.threadId,
	);
	const isStreaming = useAIAssistantStore(
		(s) => s.streams[conversationId]?.isStreaming ?? false,
	);
	const executionId = useAIAssistantStore(
		(s) => s.streams[conversationId]?.executionId,
	);
	const streamStatus = useAIAssistantStore(
		(s) => s.streams[conversationId]?.streamingStatus,
	);
	const stopping = streamStatus === 'stopping';
	const recovering =
		stopping || streamStatus === ErrorCodeDTO.replay_unavailable;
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
	const shouldRetry = (error: unknown): boolean =>
		enabled &&
		isStreaming &&
		!paused &&
		isAxiosError(error) &&
		(!error.response || error.response.status >= 500);
	const {
		data,
		isSuccess,
		error: readError,
	} = useQuery(
		[inputsKey, threadId],
		({ signal }) => getThreadInputs(threadId ?? '', signal),
		{
			enabled,
			cacheTime: 0,
			retry: false,
			refetchOnWindowFocus: true,
			refetchInterval: (response, query) => {
				const settling = response?.items.some(
					(item) =>
						item.status === 'sending' || (!isStreaming && item.status === 'queued'),
				);
				const needsRefresh = query.state.error
					? shouldRetry(query.state.error)
					: !paused && (recovering || settling);
				return needsRefresh ? 3000 : false;
			},
			onSuccess: ({ activeExecutionId }) => {
				// A paused execution keeps the same id. Fetch the saved reply and any pending decision.
				if (threadId && recovering) {
					void loadThread(threadId, { background: true });
					return;
				}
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

	const { mutateAsync, isLoading, variables, error, reset } = useMutation(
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
	useEffect(() => reset(), [threadId, executionId, reset]);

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
		!stopping &&
		executionId &&
		data?.activeExecutionId === executionId,
	);
	const previous = useRef<CreateThreadInput>();
	const submit = useCallback(
		async (
			mode: ThreadInputMode,
			content: string,
			mentions?: ManualReferenceDTO[],
		): Promise<boolean> => {
			if (
				!canSubmit ||
				!executionId ||
				!threadId ||
				saving.current.has(threadId) ||
				!content.trim()
			) {
				return false;
			}
			// Steering carries only what the user picked, never the page.
			const context =
				mode === 'steer' ? mentionsOnly(mentions) : buildContext(mentions);
			const input = {
				executionId,
				mode,
				content: content.trim(),
				...(context ? { context } : {}),
			};
			// The server may have saved the draft even if its response never arrived.
			const retry = previous.current;
			const isRetry =
				retry &&
				isEqual(retry, {
					...input,
					inputId: retry.inputId,
					timeContext: retry.timeContext,
				});
			const request: CreateThreadInput = isRetry
				? retry
				: {
						...input,
						inputId: uuidv4(),
						timeContext: { capturedAtMs: Date.now(), timeZone: timezone.value },
					};
			previous.current = request;
			const saved = await save({ action: 'create', input: request });
			if (saved && previous.current === request) {
				previous.current = undefined;
			}
			return saved;
		},
		[canSubmit, executionId, save, threadId, buildContext, timezone.value],
	);
	const connectComposer = useAIAssistantStore((s) => s.connectComposer);
	const isSaving = isLoading && variables?.threadId === threadId;
	const canFollowUp = canSubmit && !disabled && !isSaving;
	useEffect(() => {
		if (!canFollowUp) {
			return undefined;
		}
		return connectComposer(conversationId, (text) => submit('queue', text));
	}, [canFollowUp, connectComposer, conversationId, submit]);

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

	const loadError = shouldRetry(readError)
		? 'Could not load pending messages. Retrying…'
		: null;

	return {
		items: data?.items ?? [],
		canSubmit,
		isSaving,
		error:
			error && variables?.threadId === threadId ? inputError(error) : loadError,
		submit,
		edit,
		remove,
		send,
	};
}
