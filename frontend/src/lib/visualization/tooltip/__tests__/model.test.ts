import { holdRowOrder, rowOrder } from '../model';
import type { TooltipModel } from '../types';

const row = (id: string): { id: string; label: string; value: string } => ({
	id,
	label: id,
	value: '1',
});

const model: TooltipModel = {
	active: row('b'),
	sections: [{ id: 'series', rows: [row('a'), row('b'), row('c')] }],
};

describe('rowOrder', () => {
	it('lists the active row first, then the rest in section order', () => {
		expect(rowOrder(model)).toStrictEqual(['b', 'a', 'c']);
		expect(rowOrder({ ...model, active: null })).toStrictEqual(['a', 'b', 'c']);
	});
});

describe('holdRowOrder', () => {
	it('keeps the held order and marks the active row where it sits', () => {
		const held = holdRowOrder({ ...model, active: row('c') }, ['b', 'a', 'c']);

		expect(held.active).toBeNull();
		expect(held.sections[0].rows.map((entry) => entry.id)).toStrictEqual([
			'b',
			'a',
			'c',
		]);
		expect(held.sections[0].rows.map((entry) => !!entry.active)).toStrictEqual([
			false,
			false,
			true,
		]);
	});

	it('puts rows the order never saw last', () => {
		const held = holdRowOrder(
			{ ...model, sections: [{ id: 'series', rows: [row('z'), row('a')] }] },
			['b', 'a'],
		);
		expect(held.sections[0].rows.map((entry) => entry.id)).toStrictEqual([
			'a',
			'z',
		]);
	});
});
