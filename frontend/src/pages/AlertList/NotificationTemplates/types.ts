import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

/** `managed` templates ship with SigNoz and can't be edited or deleted. */
export type NotificationTemplateType = 'managed' | 'custom';

/** A notification template as `/api/v2/notification_templates` returns it. */
export interface NotificationTemplate {
	id: string;
	name: string;
	description: string;
	/** Markdown with Go template actions, as `notificationSettings.notificationBody`. */
	body: string;
	alertType: RuletypesAlertTypeDTO;
	type: NotificationTemplateType;
	/** Pre-fills new rules of its alert type; one per alert type. */
	isDefault: boolean;
	createdAt: string;
	updatedAt: string;
	createdBy?: string;
	updatedBy?: string;
}

export type PostableNotificationTemplate = Pick<
	NotificationTemplate,
	'name' | 'description' | 'body' | 'alertType' | 'isDefault'
>;

export interface ListNotificationTemplatesParams {
	alertType?: RuletypesAlertTypeDTO;
}

export interface ListNotificationTemplates200 {
	data: NotificationTemplate[];
	status: string;
}

export interface CreateNotificationTemplate201 {
	data: { id: string };
	status: string;
}

export interface GetNotificationTemplate200 {
	data: NotificationTemplate;
	status: string;
}

export type UpdateNotificationTemplate200 = GetNotificationTemplate200;
