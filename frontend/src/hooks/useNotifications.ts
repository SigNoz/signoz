import type { ReactNode } from 'react';
import { toast, type ToastAction } from '@signozhq/ui/toast';

export interface NotificationOptions {
	message: ReactNode;
	description?: ReactNode;
	/** Seconds on screen; `0` keeps it until dismissed. Errors always stay. */
	duration?: number;
	/** Showing the same key again replaces the notification. */
	key?: string;
	action?: ToastAction;
}

export interface NotificationInstance {
	success: (options: NotificationOptions) => void;
	error: (options: NotificationOptions) => void;
	info: (options: NotificationOptions) => void;
	warning: (options: NotificationOptions) => void;
	destroy: (key?: string) => void;
}

interface UseNotificationsReturn {
	notifications: NotificationInstance;
}

const DISMISS_ACTION: ToastAction = { label: 'Dismiss' };

const show =
	(variant: 'success' | 'info' | 'warning') =>
	({
		message,
		description,
		duration,
		key,
		action,
	}: NotificationOptions): void => {
		toast[variant](message, {
			description,
			id: key,
			action,
			...(duration !== undefined && { timeout: duration * 1000 }),
		});
	};

const notifications: NotificationInstance = {
	success: show('success'),
	info: show('info'),
	warning: show('warning'),
	error: ({ message, description, key, action = DISMISS_ACTION }): void => {
		toast.danger(message, { description, id: key, action });
	},
	destroy: (key): void => toast.dismiss(key),
};

const NOTIFICATIONS: UseNotificationsReturn = { notifications };

export const useNotifications = (): UseNotificationsReturn => NOTIFICATIONS;
