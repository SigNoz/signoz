import { ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';

import { Coordinates, PopoverPosition } from './types';
import { useCoordinates } from './useCoordinates';

import './styles.scss';

export { useCoordinates };
export type { ClickedData, Coordinates, PopoverPosition } from './types';

// The popover's own gap from its anchor.
const POPOVER_OFFSET = 4;

interface ContextMenuProps {
	coordinates: Coordinates | null;
	popoverPosition?: PopoverPosition | null;
	title?: string;
	items?: ReactNode;
	onClose: () => void;
	children?: ReactNode;
}

interface ContextMenuItemProps {
	children: ReactNode;
	onClick?: () => void;
	icon?: ReactNode;
	disabled?: boolean;
	danger?: boolean;
}

function ContextMenuItem({
	children,
	onClick,
	icon,
	disabled = false,
	danger = false,
}: ContextMenuItemProps): JSX.Element {
	const className = `context-menu-item${disabled ? ' disabled' : ''}${
		danger ? ' danger' : ''
	}`;

	return (
		<button
			className={className}
			onClick={disabled ? undefined : onClick}
			disabled={disabled}
			type="button"
		>
			{icon && <span className="icon">{icon}</span>}
			<span className="text">{children}</span>
		</button>
	);
}

interface ContextMenuHeaderProps {
	children: ReactNode;
}

function ContextMenuHeader({ children }: ContextMenuHeaderProps): JSX.Element {
	return <div className="context-menu-header">{children}</div>;
}

export function ContextMenu({
	coordinates,
	popoverPosition,
	title,
	items,
	onClose,
	children,
}: ContextMenuProps): JSX.Element | null {
	const handle = usePopoverHandle();
	const containerRef = useRef<HTMLDivElement>(null);
	const isOpen = Boolean(coordinates && items);
	const left = popoverPosition?.left ?? (coordinates?.x ?? 0) + 10;
	const top = popoverPosition?.top ?? (coordinates?.y ?? 0) - 10;

	useLayoutEffect(() => {
		if (isOpen) {
			handle.showAt({ x: left, y: top - POPOVER_OFFSET });
		}
	}, [handle, isOpen, left, top]);

	if (!isOpen) {
		return null;
	}

	// Portaled to body, not the host container: a modal's transformed dialog would
	// break `position: fixed` and trap the menu below it.
	const overlay = createPortal(
		<div className="context-menu">
			<div
				className="context-menu-backdrop"
				onClick={onClose}
				onKeyDown={(e): void => {
					if (e.key === 'Escape') {
						onClose();
					}
				}}
				role="button"
				tabIndex={0}
				aria-label="Close context menu"
			/>
			<div ref={containerRef} className="context-menu-popup" />
		</div>,
		document.body,
	);

	return (
		<>
			{overlay}
			{children}
			<Popover
				handle={handle}
				onOpenChange={(open: boolean): void => {
					if (!open) {
						onClose();
					}
				}}
				side="bottom"
				align="start"
				width={300}
				maxHeight={254}
				container={containerRef}
				initialFocus={false}
				testId="context-menu"
			>
				{title && <div className="context-menu-title">{title}</div>}
				{items}
			</Popover>
		</>
	);
}

// Attach Item component to ContextMenu
ContextMenu.Item = ContextMenuItem;
ContextMenu.Header = ContextMenuHeader;

// default props for ContextMenuItem
ContextMenuItem.defaultProps = {
	onClick: undefined,
	icon: undefined,
	disabled: false,
	danger: false,
};

// default props
ContextMenu.defaultProps = {
	popoverPosition: null,
	title: '',
	items: null,
	children: null,
};
export default ContextMenu;

// ENHANCEMENT:
// 1. Adjust postion based on variable height of items. Currently hardcoded to 254px. Same for width.
