import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import styles from './BlockingScreen.module.scss';

const APP_ROOT_ID = 'root';

interface BlockingScreenProps {
	/** The id of the element that names the screen. */
	labelledBy: string;
	testId?: string;
	children: ReactNode;
}

/**
 * A full-screen dialog that cannot be dismissed. `Dialog` always offers a close button.
 * It renders outside the app root, which stays inert while it is open.
 */
function BlockingScreen({
	labelledBy,
	testId,
	children,
}: BlockingScreenProps): JSX.Element {
	const panelRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const root = document.getElementById(APP_ROOT_ID);
		root?.setAttribute('inert', '');
		panelRef.current?.focus({ preventScroll: true });
		return (): void => root?.removeAttribute('inert');
	}, []);

	return createPortal(
		<div className={styles.backdrop}>
			<div
				ref={panelRef}
				className={styles.panel}
				role="dialog"
				aria-modal="true"
				aria-labelledby={labelledBy}
				tabIndex={-1}
				data-testid={testId}
			>
				{children}
			</div>
		</div>,
		document.body,
	);
}

export default BlockingScreen;
