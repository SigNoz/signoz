import {
	LOADING_THREAD_TOOLTIP,
	PENDING_APPROVAL_TOOLTIP,
	PENDING_CLARIFICATION_TOOLTIP,
	QUEUE_UNAVAILABLE_TOOLTIP,
} from '../constants';
import { useAIAssistantStore } from '../store/useAIAssistantStore';
import type { UseSendFollowUpReturn } from '../types';

import { useSendMessage } from './useSendMessage';

/** Suggested replies use the same submission callback as the composer. */
export function useSendFollowUp(): UseSendFollowUpReturn {
	const submit = useAIAssistantStore((s) =>
		s.activeConversationId ? s.queueFollowUps[s.activeConversationId] : undefined,
	);
	const sendMessage = useSendMessage();
	const disabledReason = useAIAssistantStore((s) => {
		const id = s.activeConversationId;
		if (id && s.loadingThreadIds.includes(id)) {
			return LOADING_THREAD_TOOLTIP;
		}
		if (id && s.streams[id]?.pendingApproval) {
			return PENDING_APPROVAL_TOOLTIP;
		}
		if (id && s.streams[id]?.pendingClarification) {
			return PENDING_CLARIFICATION_TOOLTIP;
		}
		return id && s.streams[id]?.isStreaming && !s.queueFollowUps[id]
			? QUEUE_UNAVAILABLE_TOOLTIP
			: null;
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
