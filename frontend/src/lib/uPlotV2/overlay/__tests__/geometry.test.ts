import { groupPoints, layoutBadgeRows, resolveOverlayHit } from '../geometry';

describe('resolveOverlayHit', () => {
	const areas: Parameters<typeof resolveOverlayHit>[0] = [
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
		{
			x: 150,
			span: [110, 190],
			badges: [{ left: 142, right: 158, top: 36, bottom: 52 }],
		},
	];

	it('picks the point nearest x within the tolerance', () => {
		expect(resolveOverlayHit(areas, 103, 100, 4)).toBe(0);
		expect(resolveOverlayHit(areas, 117, 100, 4)).toBe(1);
		expect(resolveOverlayHit(areas, 60, 100, 4)).toBeNull();
	});

	it('picks the group whose badge is under the cursor', () => {
		expect(resolveOverlayHit(areas, 107, 190, 4)).toBe(0);
		expect(resolveOverlayHit(areas, 126, 20, 4)).toBe(1);
		expect(resolveOverlayHit(areas, 150, 40, 4)).toBe(2);
	});

	it('falls back to the range the cursor is inside, behind any point', () => {
		expect(resolveOverlayHit(areas, 170, 100, 4)).toBe(2);
		expect(resolveOverlayHit(areas, 121, 100, 4)).toBe(1);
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

describe('groupPoints', () => {
	const point = (
		key: string,
		value: number,
		px = value,
	): { key: string; value: number; px: number; data: string } => ({
		key,
		value,
		px,
		data: key,
	});

	it('keeps a stack apart from a single mark whose key looks like the joined pair', () => {
		const groups = groupPoints([
			point('a', 10),
			point('b', 10),
			point('a+b', 50),
		]);
		const keys = groups.map((group) => group.key);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it('stacks points at the same value, whatever the threshold', () => {
		const groups = groupPoints([
			point('a', 100),
			point('b', 100),
			point('c', 150),
		]);

		expect(groups.map((group) => group.key)).toStrictEqual([
			'["a","b"]',
			'["c"]',
		]);
		expect(groups[0].isCluster).toBe(false);
	});

	it('clusters stacks within the threshold of the first one, measured on screen', () => {
		const groups = groupPoints(
			[point('a', 100), point('b', 110), point('c', 123), point('d', 125)],
			24,
		);

		expect(groups.map((group) => group.key)).toStrictEqual([
			'["a","b","c"]',
			'["d"]',
		]);
		expect(groups[0]).toMatchObject({ isCluster: true, px: 111 });
	});

	it('leaves nearby points apart without a threshold', () => {
		expect(groupPoints([point('a', 100), point('b', 110)])).toHaveLength(2);
	});
});
