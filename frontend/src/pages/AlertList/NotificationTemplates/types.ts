/** A notification template as the API is expected to return it. */
export interface NotificationTemplate {
	id: string;
	name: string;
	title: string;
	body: string;
	createdBy: string;
	createdAt: string;
	updatedBy: string;
	updatedAt: string;
}

export type PostableNotificationTemplate = Pick<
	NotificationTemplate,
	'name' | 'title' | 'body'
>;

export interface ListNotificationTemplates200 {
	data: NotificationTemplate[];
	status: string;
}

export interface CreateNotificationTemplate201 {
	data: NotificationTemplate;
	status: string;
}

export interface GetNotificationTemplate200 {
	data: NotificationTemplate;
	status: string;
}

export type UpdateNotificationTemplate200 = GetNotificationTemplate200;
