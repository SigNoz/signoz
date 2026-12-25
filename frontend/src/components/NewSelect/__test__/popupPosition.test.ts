import { getPopupPosition } from '../SelectShell/popupPosition';

const elementAt = (left: number, width: number): HTMLElement => {
	const element = document.createElement('div');
	element.getBoundingClientRect = (): DOMRect => new DOMRect(left, 0, width, 30);
	return element;
};

describe('getPopupPosition', () => {
	const popup = elementAt(0, 300);

	it('lines up with the trigger when it fits', () => {
		const trigger = elementAt(100, 100);

		expect(getPopupPosition(trigger, popup, 'bottomLeft').left).toBe(100);
	});

	it('stays inside the right edge of the viewport', () => {
		const right = window.innerWidth;
		const trigger = elementAt(right - 100, 100);

		expect(getPopupPosition(trigger, popup, 'bottomLeft').left).toBe(right - 304);
	});

	it('stays inside the left edge of the viewport', () => {
		const trigger = elementAt(10, 100);

		expect(getPopupPosition(trigger, popup, 'bottomRight').left).toBe(4);
	});
});
