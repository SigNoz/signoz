import { getTooltipTransform } from '../placement';

const tooltip = { width: 100, height: 50 };
const parent = { width: 800, height: 0 };

describe('getTooltipTransform', () => {
	beforeEach(() => {
		window.innerWidth = 800;
		window.innerHeight = 600;
	});

	it('sits below and right of the pointer', () => {
		expect(getTooltipTransform(20, 30, tooltip, parent)).toBe(
			'translate(30px, 40px)',
		);
	});

	it('flips near the right and bottom edges', () => {
		expect(getTooltipTransform(750, 580, tooltip, parent)).toBe(
			'translate(640px, 520px)',
		);
	});

	it('stays right when flipping would clip more', () => {
		expect(getTooltipTransform(20, 30, { width: 900, height: 50 }, parent)).toBe(
			'translate(30px, 40px)',
		);
	});
});
