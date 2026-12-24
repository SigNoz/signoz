import { HTMLAttributes, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { getTooltipTransform } from './placement';

export interface PortalTooltipProps extends HTMLAttributes<HTMLDivElement> {
	/** Viewport position of the element `left` and `top` are relative to. */
	containerBounds: { left: number; top: number };
	left?: number;
	top?: number;
	zIndex?: number;
}

/** A tooltip in `document.body` that flips to stay inside the window. */
export default function PortalTooltip({
	containerBounds,
	left = 0,
	top = 0,
	zIndex,
	style,
	children,
	...props
}: PortalTooltipProps): JSX.Element {
	const [node] = useState(() => document.createElement('div'));
	const tooltipRef = useRef<HTMLDivElement>(null);
	const [sizes, setSizes] = useState<{ tooltip: DOMRect; parent: DOMRect }>();

	useLayoutEffect(() => {
		if (zIndex !== undefined) {
			node.style.zIndex = String(zIndex);
		}
		document.body.append(node);
		return (): void => node.remove();
	}, [node, zIndex]);

	// After the append above: a detached node measures as zero.
	useLayoutEffect(() => {
		if (tooltipRef.current) {
			setSizes({
				tooltip: tooltipRef.current.getBoundingClientRect(),
				parent: node.getBoundingClientRect(),
			});
		}
	}, [node, containerBounds.left, containerBounds.top]);

	const pageLeft = left + containerBounds.left + window.scrollX;
	const pageTop = top + containerBounds.top + window.scrollY;

	return createPortal(
		<div
			{...props}
			ref={tooltipRef}
			style={{
				position: 'absolute',
				left: 0,
				top: 0,
				transform:
					sizes &&
					getTooltipTransform(pageLeft, pageTop, sizes.tooltip, sizes.parent),
				...style,
			}}
		>
			{children}
		</div>,
		node,
	);
}
