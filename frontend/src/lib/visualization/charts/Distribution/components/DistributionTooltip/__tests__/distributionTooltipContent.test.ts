import {
	buildDistributionTooltipRows,
	buildOtherMemberRows,
} from '../distributionTooltipContent';

describe('buildDistributionTooltipRows', () => {
	it('sorts the groups largest first, totals them and returns the hovered one as active', () => {
		const { active, rows, total } = buildDistributionTooltipRows({
			labels: ['cart', 'checkout'],
			colors: ['#f00', '#0f0'],
			counts: [
				[2, 6, 2],
				[1, 8, 1],
			],
			bucket: 1,
			hoveredSeries: 0,
			formatLabel: (label: string) => label.toUpperCase(),
		});

		expect(rows).toStrictEqual([
			{
				id: 'group-1',
				label: 'CHECKOUT',
				value: '8',
				color: '#0f0',
				active: false,
			},
			{ id: 'group-0', label: 'CART', value: '6', color: '#f00', active: true },
		]);
		expect(active).toBe(rows[1]);
		expect(total).toBe(14);
	});
});

describe('buildOtherMemberRows', () => {
	it('lists every member of Other, largest in the bucket first, carrying its source index', () => {
		const rows = buildOtherMemberRows({
			members: [
				{ sourceIndex: 4, label: 'a', color: '#a', counts: [1, 3] },
				{ sourceIndex: 7, label: 'b', color: '#b', counts: [0, 5] },
				{ sourceIndex: 9, label: 'c', color: '#c', counts: [2, 0] },
			],
			bucket: 1,
		});

		expect(rows.map((row) => [row.data, row.label, row.value])).toStrictEqual([
			[7, 'b', '5'],
			[4, 'a', '3'],
			[9, 'c', '0'],
		]);
	});
});
