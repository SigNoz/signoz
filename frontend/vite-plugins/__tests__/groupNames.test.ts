import { largestChunkName, nameGroups } from '../chunkPlan/groupNames';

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
		const alone = nameGroups([{ anchor: 'Logs', firstFile: 'x.js' }], 'pm-');
		const beside = nameGroups(
			[
				{ anchor: 'Alerts', firstFile: 'a.js' },
				{ anchor: 'Logs', firstFile: 'y.js' },
			],
			'pm-',
		);

		expect(alone[0]).toMatch(/^pm-[0-9a-f]{8}$/);
		expect(beside[1]).toBe(alone[0]);
		expect(beside[0]).not.toBe(beside[1]);
	});

	it('rehashes groups that share an anchor, the one with the later first file first', () => {
		const groups = [
			{ anchor: 'Logs', firstFile: 'b.js' },
			{ anchor: 'Logs', firstFile: 'a.js' },
			{ anchor: 'Logs', firstFile: 'c.js' },
		];

		const names = nameGroups(groups, 'pm-');

		expect(new Set(names).size).toBe(3);
		expect(nameGroups([...groups].reverse(), 'pm-')).toStrictEqual(
			[...names].reverse(),
		);
		expect(nameGroups([groups[1]], 'pm-')[0]).toBe(names[1]);
	});
});
