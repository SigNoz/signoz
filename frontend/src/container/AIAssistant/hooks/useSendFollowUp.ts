import { useAIAssistantStore } from '../store/useAIAssistantStore';
import type { UseSendFollowUpReturn } from '../types';
import { getSendDisabledReason } from '../utils/getSendDisabledReason';

import { useSendMessage } from './useSendMessage';

/** Suggested replies use the same submission callback as the composer. */
export function useSendFollowUp(): UseSendFollowUpReturn {
	const submit = useAIAssistantStore((s) =>
		s.activeConversationId ? s.queueFollowUps[s.activeConversationId] : undefined,
	);
	const sendMessage = useSendMessage();
	const disabledReason = useAIAssistantStore((s) => {
		const id = s.activeConversationId;
		if (!id) {
			return null;
		}
		const stream = s.streams[id];
		return getSendDisabledReason({
			isLoading: s.loadingThreadIds.includes(id),
			hasPendingApproval: Boolean(stream?.pendingApproval),
			hasPendingClarification: Boolean(stream?.pendingClarification),
			isStreaming: Boolean(stream?.isStreaming),
			canQueue: Boolean(s.queueFollowUps[id]),
		});
	});
	const sendFollowUp = async (text: string): Promise<boolean> => {
		if (disabledReason) {
			return false;
		}
		if (submit) {
			return submit(text);
		}
		void sendMessage(text);
		return true;
	};
	return { sendFollowUp, disabledReason };
}
