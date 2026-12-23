import { checkMembership } from '../checkMembership';
import { plannedCycles } from '../plannedCycles';
import { chunk, graph, ROOT } from './chunkPlanGraph';

describe('pass 2 checks', () => {
	const pass1 = graph([chunk('a'), chunk('b'), chunk('c')]);
	const groups = [
		{
			name: 'pm-0',
			files: ['a.js', 'b.js'],
			modules: [`${ROOT}/src/a.ts`, `${ROOT}/src/b.ts`],
		},
	];

	it('accepts chunks that match the plan', () => {
		const merged = {
			...chunk('pm-0'),
			modules: { ...chunk('a').modules, ...chunk('b').modules },
		};

		expect(
			checkMembership(pass1, groups, graph([merged, chunk('c')])),
		).toStrictEqual([]);
	});

	it('reports a group split across chunks and a chunk mixing plans', () => {
		const mixed = {
			...chunk('m'),
			modules: { ...chunk('b').modules, ...chunk('c').modules },
		};

		expect(
			checkMembership(pass1, groups, graph([chunk('a'), mixed])),
		).toStrictEqual([
			'm.js mixes pm-0, c.js',
			'pm-0 is split across a.js and m.js',
		]);
	});

	it('reports modules of pass 1 that pass 2 lost', () => {
		expect(
			checkMembership(pass1, groups, graph([chunk('a'), chunk('c')])),
		).toStrictEqual(['1 modules of pass 1 are missing from pass 2']);
	});

	it('finds import cycles through planned chunks only', () => {
		const g = graph([
			chunk('a', { imports: ['b'] }),
			chunk('b', { imports: ['a'] }),
			chunk('c', { imports: ['d'] }),
			chunk('d', { imports: ['c'] }),
		]);

		expect(plannedCycles(g, new Set([`${ROOT}/src/a.ts`]))).toStrictEqual([
			['a.js', 'b.js'],
		]);
	});
});
