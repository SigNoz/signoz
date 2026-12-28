import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import {
	type CreateThreadInputV2DTO,
	ErrorCodeDTO,
	InputModeDTO,
	InputStatusDTO,
	type ManualReferenceDTO,
	type ThreadInputDTO,
	type ThreadInputsDTO,
} from '@signozhq/noz-client';
import {
	getThreadInputs,
	updateThreadInput,
} from 'api/ai-assistant/threadInputs';
import { isAxiosError } from 'axios';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import isEqual from 'lodash-es/isEqual';
import { useTimezone } from 'providers/Timezone';
import { v4 as uuidv4 } from 'uuid';

import { NEXT_MESSAGE_WAIT_MS } from '../constants';
import { useAIAssistantStore } from '../store/useAIAssistantStore';
import type {
	BuildMessageContext,
	ThreadInputAction,
	UseThreadInputsReturn,
} from '../types';
import { inputError, isWaiting, mentionsOnly } from '../utils/threadInputs';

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
	const idleSince = useRef(0);
	useEffect(() => {
		if (executionId) {
			lastExecution.current = executionId;
		}
	}, [executionId]);
	useEffect(() => {
		if (!isStreaming) {
			idleSince.current = Date.now();
		}
	}, [isStreaming]);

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
		isLoading: isFirstRead,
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
						item.status === InputStatusDTO.sending ||
						(!isStreaming && item.status === InputStatusDTO.queued),
				);
				const needsRefresh = query.state.error
					? shouldRetry(query.state.error)
					: !paused && (recovering || settling);
				// The server starts the next message shortly after a reply is interrupted.
				const isStartingNext =
					!isStreaming &&
					!paused &&
					Date.now() - idleSince.current < NEXT_MESSAGE_WAIT_MS &&
					response?.items.some(isWaiting);
				if (isStartingNext) {
					return 1000;
				}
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
				const snapshot = queryClient.getQueryData<ThreadInputsDTO>([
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
			// The refresh joins a run that already started; a reload in flight would make it skip that run.
			await refresh(target);
			if (
				change.action === 'send' ||
				(change.action === 'create' && !isStreaming)
			) {
				void loadThread(target, { background: true });
			}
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

	const canQueueBehindReply =
		isStreaming &&
		!stopping &&
		isSuccess &&
		data?.activeExecutionId === executionId;
	// Typing on an idle chat must not overtake messages that still wait.
	const waitingRun =
		isStreaming || paused ? undefined : data?.items.find(isWaiting)?.executionId;
	const targetRun = canQueueBehindReply ? executionId : waitingRun;
	const canSubmit = Boolean(targetRun);
	const isChecking = isFirstRead && !isStreaming;
	const previous = useRef<CreateThreadInputV2DTO>();
	const submit = useCallback(
		async (
			mode: InputModeDTO,
			content: string,
			mentions?: ManualReferenceDTO[],
		): Promise<boolean> => {
			if (
				!canSubmit ||
				!targetRun ||
				!threadId ||
				saving.current.has(threadId) ||
				!content.trim()
			) {
				return false;
			}
			// Steering carries only what the user picked, never the page.
			const context =
				mode === InputModeDTO.steer
					? mentionsOnly(mentions)
					: buildContext(mentions);
			const input = {
				executionId: targetRun,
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
			const request: CreateThreadInputV2DTO = isRetry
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
		[canSubmit, targetRun, save, threadId, buildContext, timezone.value],
	);
	const connectComposer = useAIAssistantStore((s) => s.connectComposer);
	const isSaving = isLoading && variables?.threadId === threadId;
	// An idle chat stays connected while loading or saving: without a callback, a suggested reply is sent straight away.
	const canFollowUp =
		(canSubmit || isChecking) && !disabled && !(isStreaming && isSaving);
	useEffect(() => {
		if (!canFollowUp) {
			return undefined;
		}
		return connectComposer(conversationId, (text) =>
			submit(InputModeDTO.queue, text),
		);
	}, [canFollowUp, connectComposer, conversationId, submit]);

	const edit = useCallback(
		(input: ThreadInputDTO, content: string) =>
			save({ action: 'edit', input, content: content.trim() }),
		[save],
	);
	const remove = useCallback(
		(input: ThreadInputDTO) => save({ action: 'remove', input }),
		[save],
	);
	const send = useCallback(
		(input: ThreadInputDTO) => save({ action: 'send', input }),
		[save],
	);

	const loadError = shouldRetry(readError)
		? 'Could not load pending messages. Retrying…'
		: null;

	return {
		isLoaded: Boolean(data),
		isChecking,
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
