import { useAIAssistantStore } from '../store/useAIAssistantStore';

import { useSendMessage } from './useSendMessage';

interface UseSendFollowUpReturn {
	sendFollowUp: (text: string) => Promise<boolean>;
	disabledReason: string | null;
}

/** Suggested replies use the same submission callback as the composer. */
export function useSendFollowUp(): UseSendFollowUpReturn {
	const submit = useAIAssistantStore((s) =>
		s.activeConversationId ? s.queueFollowUps[s.activeConversationId] : undefined,
	);
	const sendMessage = useSendMessage();
	const isStreaming = useAIAssistantStore((s) =>
		Boolean(
			s.activeConversationId && s.streams[s.activeConversationId]?.isStreaming,
		),
	);
	const disabledReason = useAIAssistantStore((s) => {
		const id = s.activeConversationId;
		if (id && s.loadingThreadIds.includes(id)) {
			return 'Wait for the conversation to load';
		}
		if (id && s.streams[id]?.pendingApproval) {
			return 'Approve or reject the pending action first';
		}
		if (id && s.streams[id]?.pendingClarification) {
			return 'Answer the pending question first';
		}
		return id && s.streams[id]?.isStreaming && !s.queueFollowUps[id]
			? 'Noz can’t queue this message yet'
			: null;
	});
	const sendFollowUp = async (text: string): Promise<boolean> => {
		if (disabledReason) {
			return false;
		}
		if (isStreaming && submit) {
			return submit(text);
		}
		void sendMessage(text);
		return true;
	};
	return { sendFollowUp, disabledReason };
}
