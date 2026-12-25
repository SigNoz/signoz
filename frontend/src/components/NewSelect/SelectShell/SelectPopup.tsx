import type { MouseEventHandler, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import cx from 'classnames';

import type { SelectPlacement } from './types';
import { usePopupPosition } from './usePopupPosition';

import styles from './SelectShell.module.scss';

interface SelectPopupProps {
	open: boolean;
	/** `null` keeps the popup inside the select. */
	container: HTMLElement | null;
	triggerRef: RefObject<HTMLElement | null>;
	popupRef: RefObject<HTMLDivElement | null>;
	placement?: SelectPlacement;
	className?: string;
	onMouseDown: MouseEventHandler;
	children: ReactNode;
}

function SelectPopup({
	open,
	container,
	triggerRef,
	popupRef,
	placement = 'bottomLeft',
	className,
	onMouseDown,
	children,
}: SelectPopupProps): JSX.Element {
	const position = usePopupPosition({ open, triggerRef, popupRef, placement });

	const popup = (
		<div
			ref={popupRef}
			className={cx(styles.popup, className)}
			hidden={!open}
			style={position}
			onMouseDown={onMouseDown}
		>
			{children}
		</div>
	);

	return container ? createPortal(popup, container) : popup;
}

export default SelectPopup;
