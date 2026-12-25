import { SetStateAction } from 'react';
import { Trash2, X } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';

interface PlannedDowntimeDeleteModalProps {
	isDeleteModalOpen: boolean;
	setIsDeleteModalOpen: (value: SetStateAction<boolean>) => void;
	/** The dialog shows its loading state until the promise settles. */
	onDeleteHandler: () => Promise<void>;
	downtimeSchedule: string;
}

export function PlannedDowntimeDeleteModal(
	props: PlannedDowntimeDeleteModalProps,
): JSX.Element {
	const {
		isDeleteModalOpen,
		setIsDeleteModalOpen,
		onDeleteHandler,
		downtimeSchedule,
	} = props;

	return (
		<AlertDialog
			open={isDeleteModalOpen}
			title="Delete Schedule"
			color="danger"
			confirmText="Delete Schedule"
			confirmIcon={<Trash2 size={16} />}
			cancelIcon={<X size={16} />}
			onConfirm={onDeleteHandler}
			onCancel={(): void => setIsDeleteModalOpen(false)}
			testId="planned-downtime-delete"
		>
			{`Are you sure you want to delete - ${downtimeSchedule} schedule? Deleting a schedule is irreversible and cannot be undone.`}
		</AlertDialog>
	);
}
