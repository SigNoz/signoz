import { ReactNode } from 'react';
import { useCloseOnOutsidePress } from 'hooks/useCloseOnOutsidePress';

import styles from './CloseOnOutsidePress.module.scss';

interface CloseOnOutsidePressProps {
	isOpen: boolean;
	onClose: () => void;
	children: ReactNode;
}

/** Closes the inspector drawer inside it on a press on the page, which the drawer does not do itself. */
function CloseOnOutsidePress({
	isOpen,
	onClose,
	children,
}: CloseOnOutsidePressProps): JSX.Element {
	const onPressInside = useCloseOnOutsidePress(isOpen, onClose);

	return (
		<div className={styles.scope} onPointerDownCapture={onPressInside}>
			{children}
		</div>
	);
}

export default CloseOnOutsidePress;
