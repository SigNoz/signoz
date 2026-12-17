import { groupLines, layoutBadgeRows, resolveLineHit } from '../geometry';

describe('resolveLineHit', () => {
	const areas = [
		{
			x: 100,
			badges: [
				{ left: 92, right: 108, top: 0, bottom: 16 },
				{ left: 92, right: 108, top: 184, bottom: 200 },
			],
		},
		{
			x: 120,
			badges: [{ left: 112, right: 128, top: 18, bottom: 34 }],
		},
	];

	it('picks the line nearest x within the tolerance', () => {
		expect(resolveLineHit(areas, 103, 100, 4)).toBe(0);
		expect(resolveLineHit(areas, 117, 100, 4)).toBe(1);
		expect(resolveLineHit(areas, 110, 100, 4)).toBeNull();
	});

	it('picks the line whose badge is under the cursor', () => {
		expect(resolveLineHit(areas, 107, 190, 4)).toBe(0);
		expect(resolveLineHit(areas, 126, 20, 4)).toBe(1);
	});
});

describe('layoutBadgeRows', () => {
	it('keeps badges that fit on the first row', () => {
		expect(
			layoutBadgeRows(
				[
					{ x: 0, width: 20 },
					{ x: 40, width: 20 },
				],
				4,
			),
		).toStrictEqual([0, 0]);
	});

	it('drops a badge that would overlap to the next free row', () => {
		expect(
			layoutBadgeRows(
				[
					{ x: 30, width: 20 },
					{ x: 0, width: 20 },
					{ x: 10, width: 20 },
				],
				4,
			),
		).toStrictEqual([0, 0, 1]);
	});
});

describe('groupLines', () => {
	const line = (
		key: string,
		value: number,
		px = value,
	): {
		key: string;
		value: number;
		px: number;
		data: string;
	} => ({ key, value, px, data: key });

	it('stacks lines at the same value, whatever the threshold', () => {
		const groups = groupLines([line('a', 100), line('b', 100), line('c', 150)]);

		expect(groups.map((group) => group.key)).toStrictEqual(['a+b', 'c']);
		expect(groups[0].isCluster).toBe(false);
	});

	it('clusters stacks within the threshold of the first one, measured on screen', () => {
		const groups = groupLines(
			[line('a', 100), line('b', 110), line('c', 123), line('d', 125)],
			24,
		);

		expect(groups.map((group) => group.key)).toStrictEqual(['a+b+c', 'd']);
		expect(groups[0]).toMatchObject({ isCluster: true, px: 111 });
	});

	it('leaves nearby lines apart without a threshold', () => {
		expect(groupLines([line('a', 100), line('b', 110)])).toHaveLength(2);
	});
});
