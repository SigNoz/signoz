import { useCallback, useState } from 'react';
import type {
	DrawerCloseDetailsType,
	DrawerCloseReasonType,
} from '@signozhq/ui/drawer';

interface UseCloseSetupConfirmProps {
	/** True once closing would lose a pending setup, i.e. a setup command exists. */
	shouldConfirm: boolean;
	onClose: () => void;
}

interface UseCloseSetupConfirm {
	isConfirmOpen: boolean;
	setIsConfirmOpen: (open: boolean) => void;
	requestClose: () => void;
	handleDrawerClose: (
		reason: DrawerCloseReasonType,
		details: DrawerCloseDetailsType,
	) => void;
}

export function useCloseSetupConfirm({
	shouldConfirm,
	onClose,
}: UseCloseSetupConfirmProps): UseCloseSetupConfirm {
	const [isConfirmOpen, setIsConfirmOpen] = useState(false);

	const requestClose = useCallback((): void => {
		if (shouldConfirm) {
			setIsConfirmOpen(true);
			return;
		}
		onClose();
	}, [shouldConfirm, onClose]);

	const handleDrawerClose = useCallback(
		(reason: DrawerCloseReasonType, { cancel }: DrawerCloseDetailsType): void => {
			// `parent-close` cannot be refused, so it skips the confirm.
			if (reason === 'parent-close' || !shouldConfirm) {
				onClose();
				return;
			}
			cancel();
			setIsConfirmOpen(true);
		},
		[shouldConfirm, onClose],
	);

	return { isConfirmOpen, setIsConfirmOpen, requestClose, handleDrawerClose };
}
