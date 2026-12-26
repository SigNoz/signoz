import { isValidElement, type ReactNode, useState } from 'react';
import { CircleAlert } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';

import styles from './DeleteConfirmModal.module.scss';

interface ConfirmDeleteOptions {
	title: ReactNode;
	content?: ReactNode;
	confirmText?: string;
	onConfirm: () => void | Promise<void>;
}

interface UseDeleteConfirm {
	/** Must be rendered in the calling component for the modal to appear. */
	contextHolder: ReactNode;
	confirmDelete: (options: ConfirmDeleteOptions) => void;
}

// `AlertDialog` takes a string title, callers pass markup.
function toText(node: ReactNode): string {
	if (typeof node === 'string' || typeof node === 'number') {
		return String(node);
	}
	if (Array.isArray(node)) {
		return node.map(toText).join('');
	}
	if (isValidElement<{ children?: ReactNode }>(node)) {
		return toText(node.props.children);
	}
	return '';
}

/**
 * Shared destructive confirmation for deleting dashboards and saved views, so
 * both get the same alert icon, title and danger button.
 */
export function useDeleteConfirm(): UseDeleteConfirm {
	const [options, setOptions] = useState<ConfirmDeleteOptions | null>(null);
	const [isOpen, setIsOpen] = useState(false);

	const confirmDelete = (next: ConfirmDeleteOptions): void => {
		setOptions(next);
		setIsOpen(true);
	};

	const contextHolder = options ? (
		<AlertDialog
			open={isOpen}
			title={toText(options.title).replace(/\s+/g, ' ').trim()}
			titleIcon={<CircleAlert className={styles.icon} size="xl" />}
			color="danger"
			testId="delete-confirm-dialog"
			confirmText={options.confirmText ?? 'Delete'}
			onConfirm={async (): Promise<void> => {
				await options.onConfirm();
				setIsOpen(false);
			}}
			onCancel={(): void => setIsOpen(false)}
		>
			{options.content}
		</AlertDialog>
	) : null;

	return { contextHolder, confirmDelete };
}
