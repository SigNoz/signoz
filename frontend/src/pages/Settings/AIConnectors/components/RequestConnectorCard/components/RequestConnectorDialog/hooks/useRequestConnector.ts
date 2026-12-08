import { useState } from 'react';
import { toast } from '@signozhq/ui/toast';
import logEvent from 'api/common/logEvent';

import { CONNECTOR_REQUEST_EVENT } from 'pages/Settings/AIConnectors/constants';

interface RequestConnector {
	isSubmitting: boolean;
	submit: (connector: string) => Promise<boolean>;
}

export function useRequestConnector(): RequestConnector {
	const [isSubmitting, setIsSubmitting] = useState(false);

	const submit = async (connector: string): Promise<boolean> => {
		setIsSubmitting(true);
		try {
			const response = await logEvent(CONNECTOR_REQUEST_EVENT, {
				connector: connector.trim(),
			});
			if (response?.statusCode !== 200) {
				toast.danger(response?.error || 'Could not send the request.', {
					action: { label: 'Dismiss' },
				});
				return false;
			}
			toast.success('Thanks, we got your connector request.');
			return true;
		} catch {
			toast.danger('Could not send the request.', {
				action: { label: 'Dismiss' },
			});
			return false;
		} finally {
			setIsSubmitting(false);
		}
	};

	return { isSubmitting, submit };
}
