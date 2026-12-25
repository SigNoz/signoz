import { useCallback, useLayoutEffect, useState } from 'react';

interface ContainerBounds {
	left: number;
	top: number;
}

interface TooltipState<T> {
	tooltipData: T | undefined;
	tooltipLeft: number;
	tooltipTop: number;
}

interface UsePortalTooltipResult<T> extends Partial<TooltipState<T>> {
	tooltipOpen: boolean;
	showTooltip: (state: TooltipState<T>) => void;
	hideTooltip: () => void;
	/** Ref for the element tooltip coordinates are relative to. */
	containerRef: (element: Element | null) => void;
	containerBounds: ContainerBounds;
}

/** State for a PortalTooltip, plus the viewport position of its container. */
export function usePortalTooltip<T>(): UsePortalTooltipResult<T> {
	const [state, setState] = useState<TooltipState<T> | null>(null);
	const [element, setElement] = useState<Element | null>(null);
	const [containerBounds, setContainerBounds] = useState<ContainerBounds>({
		left: 0,
		top: 0,
	});

	useLayoutEffect(() => {
		if (!element) {
			return undefined;
		}
		const update = (): void => {
			const { left, top } = element.getBoundingClientRect();
			setContainerBounds((previous) =>
				previous.left === left && previous.top === top ? previous : { left, top },
			);
		};
		const observer = new ResizeObserver(update);
		observer.observe(element);
		// Capture, so scrolling any ancestor counts.
		window.addEventListener('scroll', update, { capture: true, passive: true });
		window.addEventListener('resize', update);
		update();
		return (): void => {
			observer.disconnect();
			window.removeEventListener('scroll', update, true);
			window.removeEventListener('resize', update);
		};
	}, [element]);

	// Inline ref callbacks detach with null on every render.
	const containerRef = useCallback((node: Element | null): void => {
		if (node) {
			setElement(node);
		}
	}, []);

	const hideTooltip = useCallback((): void => setState(null), []);

	return {
		tooltipOpen: state !== null,
		tooltipData: state?.tooltipData,
		tooltipLeft: state?.tooltipLeft,
		tooltipTop: state?.tooltipTop,
		showTooltip: setState,
		hideTooltip,
		containerRef,
		containerBounds,
	};
}
