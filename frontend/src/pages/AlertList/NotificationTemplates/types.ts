import type { NotificationtemplatetypesNotificationTemplateDTO } from 'api/generated/services/sigNoz.schemas';

export type NotificationTemplate =
	NotificationtemplatetypesNotificationTemplateDTO;

export interface UseTemplateDeleteReturn {
	/** The template waiting for its delete to be confirmed. */
	template: NotificationTemplate | null;
	onRequest: (template: NotificationTemplate) => void;
	onCancel: () => void;
	onConfirm: () => Promise<void>;
}
