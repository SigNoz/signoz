import { toast } from '@signozhq/ui/toast';
import logEvent from 'api/common/logEvent';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import { AIConnectorEvents } from 'pages/Settings/AIConnectors/events';

const REQUEST_FAILED = 'Could not send the request.';

async function requestConnector(connector: string): Promise<void> {
	const response = await logEvent(AIConnectorEvents.Requested, {
		connector: connector.trim(),
	});
	if (response.statusCode !== 200) {
		throw new Error(response.error || REQUEST_FAILED);
	}
}

export function useRequestConnector(): UseMutationResult<void, Error, string> {
	return useMutation({
		mutationFn: requestConnector,
		onSuccess: () => {
			toast.success('Thanks, we got your connector request.');
		},
		onError: (error) => {
			toast.danger(error.message || REQUEST_FAILED, {
				action: { label: 'Dismiss' },
			});
		},
	});
}
