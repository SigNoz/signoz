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

export type NotificationStatus = 'firing' | 'resolved';

export interface TemplatePreviewRequest {
	title: string;
	body: string;
	status: NotificationStatus;
}

export interface PreviewBody {
	/** HTML rendered for the channel; sanitise before inserting. */
	content: string;
}

export interface PreviewMessage {
	title: string;
	/** Empty for channels that show only the title, e.g. PagerDuty. */
	bodies: PreviewBody[];
}

export interface PreviewChannel {
	name: string;
	type: string;
	messages: PreviewMessage[];
}

/** Carries no position: the editor finds `variable` in the text. */
export interface PreviewIssue {
	code: string;
	message: string;
	variable?: string;
	channel?: string;
}

export interface TemplatePreview {
	channels: PreviewChannel[];
	errors: PreviewIssue[];
	warnings: PreviewIssue[];
}

export interface PreviewNotificationTemplate200 {
	data: TemplatePreview;
	status: string;
}
