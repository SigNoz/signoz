import { useCallback, useState } from 'react';
import { useQueryClient } from 'react-query';
import { toast } from '@signozhq/ui/toast';
import {
	invalidateListNotificationTemplates,
	useDeleteNotificationTemplate,
} from 'api/generated/services/notificationtemplates';

import type { NotificationTemplate } from '../types';
import { templateErrorMessage } from '../utils';

interface UseTemplateDeleteReturn {
	/** The template waiting for its delete to be confirmed. */
	template: NotificationTemplate | null;
	onRequest: (template: NotificationTemplate) => void;
	onCancel: () => void;
	onConfirm: () => Promise<void>;
}

export function useTemplateDelete(): UseTemplateDeleteReturn {
	const queryClient = useQueryClient();
	const [template, setTemplate] = useState<NotificationTemplate | null>(null);
	const { mutateAsync } = useDeleteNotificationTemplate();

	const onCancel = useCallback((): void => setTemplate(null), []);

	const onConfirm = useCallback(async (): Promise<void> => {
		if (!template) {
			return;
		}
		try {
			await mutateAsync({ pathParams: { id: template.id } });
			await invalidateListNotificationTemplates(queryClient);
		} catch (error) {
			toast.danger('Failed to delete template', {
				description: templateErrorMessage(error),
				action: { label: 'Close' },
			});
		}
		setTemplate(null);
	}, [template, mutateAsync, queryClient]);

	return { template, onRequest: setTemplate, onCancel, onConfirm };
}
