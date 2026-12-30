import type { PieSlice } from 'lib/visualization/charts/types';
import {
	compareSlices,
	getSliceHitKey,
} from 'lib/visualization/charts/Pie/utils/slices';

describe('Pie slices', () => {
	describe('compareSlices', () => {
		it('orders largest first with the grouped slice last', () => {
			const slice = (label: string, value: number, grouped = false): PieSlice => ({
				label,
				value,
				color: '#000000',
				...(grouped ? { groupedMembers: [] } : {}),
			});
			const slices = [
				slice('small', 1),
				slice('Other', 500, true),
				slice('big', 100),
			];

			expect([...slices].sort(compareSlices).map((s) => s.label)).toStrictEqual([
				'big',
				'small',
				'Other',
			]);
		});
	});
	describe('getSliceHitKey', () => {
		const slice: PieSlice = {
			label: 'cart',
			value: 1,
			color: '#000000',
			queryName: 'A',
			labels: { env: 'prod', service: 'cart' },
		};

		it('survives a refresh that changes the value or the label order', () => {
			expect(
				getSliceHitKey({
					...slice,
					value: 2,
					labels: { service: 'cart', env: 'prod' },
				}),
			).toBe(getSliceHitKey(slice));
		});

		it.each<[string, Partial<PieSlice>]>([
			['another query', { queryName: 'B' }],
			['other group-by values', { labels: { env: 'dev', service: 'cart' } }],
			['another value column', { label: 'p99' }],
		])('tells apart %s', (_, overrides) => {
			expect(getSliceHitKey({ ...slice, ...overrides })).not.toBe(
				getSliceHitKey(slice),
			);
		});

		it('tells the grouped slice from a source slice named Other', () => {
			const other: PieSlice = { label: 'Other', value: 1, color: '#000000' };

			expect(getSliceHitKey({ ...other, groupedMembers: [] })).not.toBe(
				getSliceHitKey(other),
			);
		});
	});
});
