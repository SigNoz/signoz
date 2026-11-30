import { buildModel } from '../chunkPlan/buildModel';
import { MergeState } from '../chunkPlan/mergeState';
import { planTarget } from '../chunkPlan/planTarget';
import { chunk, entry, graph, route } from './chunkPlanGraph';

const SHARED = ['s1', 's2', 's3', 's4', 's5'];

function sharedGraph(): ReturnType<typeof graph> {
	return graph([
		entry(['r1', 'r2']),
		route('r1', SHARED),
		route('r2', SHARED),
		...SHARED.map((s) => chunk(s)),
	]);
}

const PAGES = { p1: ['src/r1.ts'], p2: ['src/r2.ts'] };

const groupsWith = (
	plan: ReturnType<typeof planTarget>,
	file: string,
): string[][] =>
	plan.groups.map((g) => g.files).filter((files) => files.includes(file));

describe('planTarget', () => {
	it('merges shared lazy chunks until every page is at or under the target', () => {
		const model = buildModel(sharedGraph(), PAGES);
		expect(model.pages[0].starts).toHaveLength(1);

		const plan = planTarget(model, { target: 4 });

		expect(plan.stop).toBe('target');
		expect(plan.requests).toStrictEqual({ p1: 4, p2: 4 });
		expect(plan.groups.flatMap((g) => g.files)).not.toContain('r1.js');
	});

	it('never merges two chunks that a third one links into a cycle', () => {
		// a -> x -> b: a group of a and b would import x, which imports it back.
		const g = graph([
			entry(['r']),
			route('r', ['a', 'b']),
			chunk('a', { imports: ['x'] }),
			chunk('b'),
			chunk('x', { imports: ['b'] }),
		]);
		const model = buildModel(g, { p: ['src/r.ts'] });
		const state = new MergeState(model);
		expect(state.createsCycle(1, 2)).toBe(true);

		const plan = planTarget(model, { target: 4 });

		expect(plan.stop).toBe('target');
		for (const files of groupsWith(plan, 'a.js')) {
			expect(files.includes('b.js') && !files.includes('x.js')).toBe(false);
		}
	});

	it('does not merge a chunk whose dependency only part of the group audience loads', () => {
		// c needs d; merging c with anything p1 loads would drag d onto p1.
		const g = graph([
			entry(['r1', 'r2']),
			route('r1', ['s1', 's2', 's3']),
			route('r2', ['c', 's1', 's2', 's3']),
			chunk('c', { imports: ['d'] }),
			chunk('d', { size: 50_000 }),
			chunk('s1'),
			chunk('s2'),
			chunk('s3'),
		]);

		const plan = planTarget(buildModel(g, PAGES), { target: 5 });

		expect(plan.stop).toBe('target');
		for (const files of groupsWith(plan, 'c.js')) {
			expect(files.filter((f) => f.startsWith('s'))).toStrictEqual([]);
		}
	});

	it('returns the same plan for the same input', () => {
		const first = planTarget(buildModel(sharedGraph(), PAGES), { target: 3 });
		const second = planTarget(buildModel(sharedGraph(), PAGES), { target: 3 });

		expect(second.groups).toStrictEqual(first.groups);
		expect([...second.moduleGroup]).toStrictEqual([...first.moduleGroup]);
	});

	it.each([
		['no pages', {}],
		['pages with unknown modules only', { gone: ['src/Removed.tsx'] }],
	])('targets the dynamic entries when given %s', (_label, pages) => {
		const model = buildModel(sharedGraph(), pages);
		expect(model.pages.filter((p) => !p.named).every((p) => p.targeted)).toBe(
			true,
		);

		const plan = planTarget(model, { target: 4 });

		expect(plan.stop).toBe('target');
		expect(plan.groups.length).toBeGreaterThan(0);
	});
});
