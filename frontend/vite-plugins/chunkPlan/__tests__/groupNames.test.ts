import { largestChunkName, nameGroups } from '../groupNames';

describe('largestChunkName', () => {
	it('picks the chunk with the most bytes, then the smallest name', () => {
		const names = ['c', 'a', 'b', 'z'];
		const size = [10, 10, 30, 99];

		expect(largestChunkName([0, 1], size, names)).toBe('a');
		expect(largestChunkName([0, 1, 2], size, names)).toBe('b');
	});
});

describe('nameGroups', () => {
	it('names a group from its anchor alone', () => {
		const alone = nameGroups([{ anchor: 'Logs', firstModule: 'x.ts' }], 'pm-');
		const beside = nameGroups(
			[
				{ anchor: 'Alerts', firstModule: 'a.ts' },
				{ anchor: 'Logs', firstModule: 'y.ts' },
			],
			'pm-',
		);

		expect(alone[0]).toBe('pm-Logs');
		expect(beside[1]).toBe(alone[0]);
		expect(beside[0]).not.toBe(beside[1]);
	});

	it('numbers groups that share an anchor, by first module', () => {
		const groups = [
			{ anchor: 'Logs', firstModule: 'b.ts' },
			{ anchor: 'Logs', firstModule: 'a.ts' },
			{ anchor: 'Logs', firstModule: 'c.ts' },
		];

		const names = nameGroups(groups, 'pm-');

		expect(names).toStrictEqual(['pm-Logs-2', 'pm-Logs', 'pm-Logs-3']);
		expect(nameGroups([...groups].reverse(), 'pm-')).toStrictEqual(
			[...names].reverse(),
		);
		expect(nameGroups([groups[1]], 'pm-')[0]).toBe(names[1]);
	});

	it('replaces characters that do not belong in a file name', () => {
		expect(
			nameGroups([{ anchor: 'a b/c+d.e_f-g', firstModule: 'x.ts' }], 'pm-'),
		).toStrictEqual(['pm-a_b_c_d.e_f-g']);
	});

	it('skips a counter name that another anchor already holds', () => {
		const names = nameGroups(
			[
				{ anchor: 'Logs', firstModule: 'a.ts' },
				{ anchor: 'Logs', firstModule: 'b.ts' },
				{ anchor: 'Logs-2', firstModule: 'c.ts' },
			],
			'pm-',
		);

		expect(new Set(names).size).toBe(3);
	});
});
