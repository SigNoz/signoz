import {
	LOADING_THREAD_TOOLTIP,
	PENDING_APPROVAL_TOOLTIP,
	PENDING_CLARIFICATION_TOOLTIP,
	QUEUE_UNAVAILABLE_TOOLTIP,
} from '../constants';

interface SendState {
	isLoading: boolean;
	hasPendingApproval: boolean;
	hasPendingClarification: boolean;
	isSaving?: boolean;
	isStreaming: boolean;
	canQueue: boolean;
}

/** Why a message cannot be sent right now, or null when it can. The first match wins. */
export function getSendDisabledReason({
	isLoading,
	hasPendingApproval,
	hasPendingClarification,
	isSaving = false,
	isStreaming,
	canQueue,
}: SendState): string | null {
	if (isLoading) {
		return LOADING_THREAD_TOOLTIP;
	}
	if (hasPendingApproval) {
		return PENDING_APPROVAL_TOOLTIP;
	}
	if (hasPendingClarification) {
		return PENDING_CLARIFICATION_TOOLTIP;
	}
	if (isSaving) {
		return 'Saving your message…';
	}
	return isStreaming && !canQueue ? QUEUE_UNAVAILABLE_TOOLTIP : null;
}
