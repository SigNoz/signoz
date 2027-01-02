import type { ReactNode } from 'react';
import { keepEscapeInside, keepPanelsOpen } from 'lib/keepPanelsOpen/utils';

import styles from './KeepPanelsOpen.module.scss';

interface KeepPanelsOpenProps {
	children: ReactNode;
}

/** Presses and Escape in here, portals included, leave the page's details panels open. */
function KeepPanelsOpen({ children }: KeepPanelsOpenProps): JSX.Element {
	return (
		<div
			role="presentation"
			className={styles.keepPanelsOpen}
			onPointerDownCapture={keepPanelsOpen}
			onMouseDownCapture={keepPanelsOpen}
			onKeyDown={keepEscapeInside}
		>
			{children}
		</div>
	);
}

export default KeepPanelsOpen;
