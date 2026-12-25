interface VirtualListLayout {
	viewportHeight: number;
	itemHeight: number;
}

const SCROLLER = '[data-virtual-scroller]';

const isScroller = (element: HTMLElement): boolean => element.matches(SCROLLER);
const isRow = (element: HTMLElement): boolean =>
	element.matches(`${SCROLLER} [data-index]`);

/**
 * Gives `VirtualList` and `VirtualGrid` a size in jsdom, which has no layout, so
 * they mount the rows that fit. Call it at the top of a file or `describe`.
 */
export function mockVirtualListLayout({
	viewportHeight,
	itemHeight,
}: VirtualListLayout): void {
	const { prototype } = HTMLElement;
	const properties = [
		'offsetHeight',
		'clientHeight',
		'scrollHeight',
		'scrollTo',
	] as const;
	let originals: Array<[string, PropertyDescriptor | undefined]> = [];

	const defineHeight = (
		name: 'offsetHeight' | 'clientHeight' | 'scrollHeight',
		read: (element: HTMLElement) => number | undefined,
	): void => {
		const own = Object.getOwnPropertyDescriptor(prototype, name);
		Object.defineProperty(prototype, name, {
			configurable: true,
			get(this: HTMLElement) {
				// Read late: `TableLayoutProvider` replaces the `Element` getters on mount.
				const fallback =
					own ?? Object.getOwnPropertyDescriptor(Element.prototype, name);
				return read(this) ?? fallback?.get?.call(this) ?? 0;
			},
		});
	};

	beforeEach(() => {
		originals = properties.map((name) => [
			name,
			Object.getOwnPropertyDescriptor(prototype, name),
		]);

		defineHeight('offsetHeight', (element) => {
			if (isScroller(element)) {
				return viewportHeight;
			}
			return isRow(element) ? itemHeight : undefined;
		});
		defineHeight('clientHeight', (element) =>
			isScroller(element) ? viewportHeight : undefined,
		);
		defineHeight('scrollHeight', (element) => {
			if (!isScroller(element)) {
				return undefined;
			}
			const sizer = Array.from(element.children).find(
				(child): child is HTMLElement =>
					child instanceof HTMLElement && child.style.height !== '',
			);
			return sizer ? parseFloat(sizer.style.height) : 0;
		});
		Object.defineProperty(prototype, 'scrollTo', {
			configurable: true,
			value(this: HTMLElement, options: ScrollToOptions) {
				const top = options.top ?? 0;
				if (this.scrollTop !== top) {
					this.scrollTop = top;
					this.dispatchEvent(new Event('scroll'));
				}
			},
		});
	});

	afterEach(() => {
		originals.forEach(([name, descriptor]) => {
			if (descriptor) {
				Object.defineProperty(prototype, name, descriptor);
			} else {
				Reflect.deleteProperty(prototype, name);
			}
		});
	});
}
