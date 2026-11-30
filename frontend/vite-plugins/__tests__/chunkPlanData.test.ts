import { checkMembership } from '../chunkPlan/checkMembership';
import { decodePages, pagesCoverage } from '../chunkPlan/pagesData';
import { plannedCycles } from '../chunkPlan/plannedCycles';
import { chunk, graph, ROOT } from './chunkPlanGraph';

describe('pages data', () => {
	it('decodes a module mask into the pages that load it', () => {
		expect(
			decodePages({
				pages: ['a', 'b'],
				modules: { 'src/x.ts': 3, 'src/y.ts': 2 },
			}),
		).toStrictEqual({ a: ['src/x.ts'], b: ['src/x.ts', 'src/y.ts'] });
	});

	it('drops ids the build does not have and counts them', () => {
		const coverage = pagesCoverage(
			{ a: ['src/x.ts', 'src/gone.ts'], b: ['src/x.ts'] },
			new Set(['src/x.ts']),
		);

		expect(coverage).toStrictEqual({
			pages: { a: ['src/x.ts'], b: ['src/x.ts'] },
			missing: 1,
			total: 2,
		});
	});
});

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
