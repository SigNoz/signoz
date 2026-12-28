import { useCallback, useRef } from 'react';
import {
	type CreateThreadInputV2DTO,
	InputModeDTO,
	type ManualReferenceDTO,
} from '@signozhq/noz-client';
import isEqual from 'lodash-es/isEqual';
import { useTimezone } from 'providers/Timezone';
import { v4 as uuidv4 } from 'uuid';

import type {
	UseSubmitThreadInputArgs,
	UseSubmitThreadInputReturn,
} from '../types';
import { mentionsOnly } from '../utils/threadInputs';

/** Queues or steers a draft; sending an unchanged draft again after a failure reuses its input ID. */
export function useSubmitThreadInput({
	threadId,
	targetRun,
	buildContext,
	saving,
	save,
}: UseSubmitThreadInputArgs): UseSubmitThreadInputReturn {
	const { timezone } = useTimezone();
	const previous = useRef<CreateThreadInputV2DTO>();
	return useCallback(
		async (
			mode: InputModeDTO,
			content: string,
			mentions?: ManualReferenceDTO[],
		): Promise<boolean> => {
			if (
				!targetRun ||
				!threadId ||
				saving.current?.has(threadId) ||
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
		[targetRun, saving, save, threadId, buildContext, timezone.value],
	);
}
