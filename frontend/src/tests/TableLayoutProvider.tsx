import { ReactNode, useEffect, useState } from 'react';
import { act } from '@testing-library/react';

interface TableLayoutProviderProps {
	viewportHeight: number;
	rowHeight: number;
	children: ReactNode;
}

type Layout = Pick<TableLayoutProviderProps, 'viewportHeight' | 'rowHeight'>;

const SCROLLER_SELECTOR = '[data-table-scroller]';
const ROW_SELECTOR = 'tr[data-index]';
const SPACER_SELECTOR = '[data-table-spacer]';

const contentHeight = (scroller: Element, rowHeight: number): number => {
	const spacers = Array.from(
		scroller.querySelectorAll<HTMLElement>(SPACER_SELECTOR),
	).reduce((total, spacer) => total + parseFloat(spacer.style.height), 0);

	return spacers + scroller.querySelectorAll(ROW_SELECTOR).length * rowHeight;
};

const overrideGetter = (
	prototype: object,
	name: string,
	read: (element: Element) => number | undefined,
): (() => void) => {
	const original = Object.getOwnPropertyDescriptor(
		prototype,
		name,
	) as PropertyDescriptor;

	Object.defineProperty(prototype, name, {
		...original,
		get(this: Element): number {
			return read(this) ?? original.get?.call(this);
		},
	});

	return (): void => {
		Object.defineProperty(prototype, name, original);
	};
};

/** Browsers send `scroll` after the current task, so this does too. */
function scrollTo(this: Element, options?: ScrollToOptions | number): void {
	if (typeof options !== 'object') {
		return;
	}
	this.scrollTop = options.top ?? this.scrollTop;
	this.scrollLeft = options.left ?? this.scrollLeft;
	queueMicrotask(() => {
		act(() => {
			this.dispatchEvent(new Event('scroll'));
		});
	});
}

const mockLayout = ({ viewportHeight, rowHeight }: Layout): (() => void) => {
	const originalScrollTo = Element.prototype.scrollTo;
	Element.prototype.scrollTo = scrollTo as typeof originalScrollTo;

	const restores = [
		overrideGetter(Element.prototype, 'clientHeight', (element) =>
			element.matches(SCROLLER_SELECTOR) ? viewportHeight : undefined,
		),
		overrideGetter(Element.prototype, 'scrollHeight', (element) =>
			element.matches(SCROLLER_SELECTOR)
				? contentHeight(element, rowHeight)
				: undefined,
		),
		overrideGetter(HTMLElement.prototype, 'offsetHeight', (element) =>
			element.matches(ROW_SELECTOR) ? rowHeight : undefined,
		),
	];

	return (): void => {
		Element.prototype.scrollTo = originalScrollTo;
		restores.reverse().forEach((restore) => restore());
	};
};

/**
 * jsdom has no layout, so a virtualized `TanStackTable` renders no rows. While mounted,
 * gives its scroll container and rows the heights passed in.
 */
export function TableLayoutProvider({
	viewportHeight,
	rowHeight,
	children,
}: TableLayoutProviderProps): JSX.Element {
	// The table reads its size in a layout effect, which runs before any effect here.
	const [restore] = useState(() => mockLayout({ viewportHeight, rowHeight }));

	useEffect(() => restore, [restore]);

	return <>{children}</>;
}
