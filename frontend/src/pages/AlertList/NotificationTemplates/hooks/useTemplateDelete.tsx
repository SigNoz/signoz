import { ReactNode } from 'react';
import { useQueryClient } from 'react-query';
import { Typography } from '@signozhq/ui/typography';
import { useDeleteConfirm } from 'components/DeleteConfirmModal/useDeleteConfirm';
import styles from 'components/DeleteConfirmModal/DeleteConfirmModal.module.scss';
import { useNotifications } from 'hooks/useNotifications';

import type { NotificationTemplate } from '../types';
import { invalidateListNotificationTemplates } from '../utils';
import { useDeleteNotificationTemplate } from './useDeleteNotificationTemplate';

export interface TemplateDeleteState {
	/** Must be rendered by the caller for the confirmation to appear. */
	contextHolder: ReactNode;
	request: (template: NotificationTemplate) => void;
}

export function useTemplateDelete(): TemplateDeleteState {
	const queryClient = useQueryClient();
	const { notifications } = useNotifications();
	const { contextHolder, confirmDelete } = useDeleteConfirm();
	const { mutateAsync } = useDeleteNotificationTemplate();

	const request = (template: NotificationTemplate): void => {
		confirmDelete({
			title: (
				<Typography
					variant="paragraph"
					size="medium"
					weight="bold"
					color="inherit"
					as="h5"
					marginY={4}
					textOverflow="wrap"
				>
					Are you sure you want to delete the
					<span className={styles.name}>
						<Typography
							variant="paragraph"
							size="medium"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							{' '}
							{template.name}{' '}
						</Typography>
					</span>
					template?
				</Typography>
			),
			onConfirm: async (): Promise<void> => {
				try {
					await mutateAsync({ pathParams: { id: template.id } });
					await invalidateListNotificationTemplates(queryClient);
				} catch (error) {
					notifications.error({
						message: 'Failed to delete template',
						description: (error as Error).message,
					});
				}
			},
		});
	};

	return { contextHolder, request };
}
