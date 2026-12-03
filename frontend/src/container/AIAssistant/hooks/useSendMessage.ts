import { useCallback } from 'react';
import { useTimezone } from 'providers/Timezone';

import { useAIAssistantStore } from '../store/useAIAssistantStore';
import type { SendMessageOptions } from '../types';

type SendMessage = (
	text: string,
	options?: Omit<SendMessageOptions, 'timeContext'>,
) => Promise<void>;

/** Sends with the time the user pressed Send and the timezone selected in SigNoz. */
export function useSendMessage(): SendMessage {
	const sendMessage = useAIAssistantStore((s) => s.sendMessage);
	const { timezone } = useTimezone();

	return useCallback<SendMessage>(
		(text, options) =>
			sendMessage(text, {
				...options,
				timeContext: { capturedAtMs: Date.now(), timeZone: timezone.value },
			}),
		[sendMessage, timezone.value],
	);
}
