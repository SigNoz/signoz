import { buildModel, resolveImports } from '../buildModel';
import { planTarget } from '../planTarget';
import { staticPages } from '../staticPages';
import type { ChunkGraph, ChunkPlan } from '../types';
import { chunk, entry, graph, hashed, route } from './chunkPlanGraph';

const SHARED = ['s1', 's2', 's3', 's4', 's5'];

const plain = graph([
	entry(['r1', 'r2']),
	route('r1', SHARED),
	route('r2', SHARED),
	...SHARED.map((s) => chunk(s)),
]);

const planOf = (source: ChunkGraph): ChunkPlan =>
	planTarget(buildModel(source, staticPages(source, 1)), { target: 4 });

describe('a graph with an import map and hashed file names', () => {
	it('resolves imports through the import map and drops external ones', () => {
		const source = hashed(plain, 'h1');
		source.chunks[1].imports.push('https://example.com/external.js');

		const [index, r1] = resolveImports(source);

		expect(index.dynamicImports).toStrictEqual([
			'assets/r1-h1.js',
			'assets/r2-h1.js',
		]);
		expect(r1.imports).toStrictEqual(SHARED.map((s) => `assets/${s}-h1.js`));
	});

	it('fails on an import that matches no chunk', () => {
		const source = hashed(plain, 'h1');
		source.importMap = {};

		expect(() => resolveImports(source)).toThrow(
			'chunk plan: 7 imports match no chunk: assets/r1-key.js, assets/r2-key.js,',
		);
	});

	it('plans the same groups whatever the hashes', () => {
		const expected = planOf(plain);
		const plan = planOf(hashed(plain, 'h1'));

		expect(expected.groups.length).toBeGreaterThan(0);
		expect(plan.stop).toBe('target');
		expect([...plan.moduleGroup]).toStrictEqual([...expected.moduleGroup]);
		expect([...planOf(hashed(plain, 'h2')).moduleGroup]).toStrictEqual([
			...expected.moduleGroup,
		]);
	});
});
