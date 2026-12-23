import { buildModel } from '../buildModel';
import { MergeState } from '../mergeState';
import { planTarget } from '../planTarget';
import type { GraphChunk } from '../types';
import { chunk, entry, graph, ROOT, route } from './chunkPlanGraph';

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

describe('planTarget group names', () => {
	const sharedWith = (
		shared: string[],
		bigSize = 1000,
	): ReturnType<typeof graph> =>
		graph([
			entry(['r1', 'r2']),
			route('r1', shared),
			route('r2', shared),
			...shared.map((s, i) => chunk(s, { size: i === 0 ? bigSize : 1000 })),
		]);

	const nameOf = (shared: string[]): string => {
		const plan = planTarget(buildModel(sharedWith(shared, 9000), PAGES), {
			target: 3,
		});

		expect(plan.stop).toBe('target');
		expect(plan.groups).toHaveLength(1);
		return plan.groups[0].name;
	};

	it('names a group after its largest chunk', () => {
		const name = nameOf(['zbig', 's2', 's3', 's4']);

		expect(name).toBe('pm-zbig');
		expect(nameOf(['zbig', 's2', 's3', 's4', 's5'])).toBe(name);
		expect(nameOf(['zbig', 's2', 'other', 's4'])).toBe(name);
		expect(nameOf(['zhuge', 's2', 's3', 's4'])).not.toBe(name);
	});

	it('keeps the name of the group that holds the largest chunk when a release adds a chunk', () => {
		const planFor = (shared: string[]): ReturnType<typeof planTarget> =>
			planTarget(buildModel(sharedWith(shared), PAGES), { target: 4 });
		const nameWithBig = (
			plan: ReturnType<typeof planTarget>,
		): string | undefined =>
			plan.groups.find((g) => g.files.includes('s1.js'))?.name;

		const before = planFor(['s1', 's2', 's3', 's4', 's5']);
		const after = planFor(['s1', 's2', 's3', 's4', 's5', 's6']);

		expect(after.stop).toBe('target');
		expect(nameWithBig(before)).toBeDefined();
		expect(nameWithBig(after)).toBe(nameWithBig(before));
	});
});

describe('planTarget names of groups that share an anchor', () => {
	it('do not depend on the content hashes', () => {
		// Two routes with their own chunks, each led by a chunk named `index`.
		const namesFor = (hashA: string, hashB: string): (string | undefined)[] => {
			const own = (id: string, hash: string): GraphChunk[] => [
				{
					...chunk('index', { size: 9000, modules: [`${ROOT}/src/${id}/index.ts`] }),
					fileName: `index-${hash}.js`,
				},
				chunk(`z${id}`),
			];
			const files = (hash: string, id: string): string[] => [
				`index-${hash}`,
				`z${id}`,
			];
			const plan = planTarget(
				buildModel(
					graph([
						entry(['r1', 'r2']),
						route('r1', files(hashA, 'a')),
						route('r2', files(hashB, 'b')),
						...own('a', hashA),
						...own('b', hashB),
					]),
					PAGES,
				),
				{ target: 3 },
			);
			return ['a', 'b'].map((id) =>
				plan.moduleGroup.get(`${ROOT}/src/${id}/index.ts`),
			);
		};

		expect(namesFor('h1', 'h2')).toStrictEqual(['pm-index', 'pm-index-2']);
		expect(namesFor('h2', 'h1')).toStrictEqual(['pm-index', 'pm-index-2']);
	});
});

describe('planTarget with churn', () => {
	it('merges two stable chunks rather than a stable one with a hot one', () => {
		// h comes first, so without churn the tie between equal-audience pairs picks h.
		const g = graph([
			entry(['r1']),
			route('r1', ['h', 's1', 's2']),
			chunk('h'),
			chunk('s1'),
			chunk('s2'),
		]);
		const rate = (key: string): number => (key === 'src/h.ts' ? 0.5 : 0.01);

		const plan = planTarget(buildModel(g, { p1: ['src/r1.ts'] }), {
			target: 4,
			rate,
			chunkRenameRate: 0,
		});

		expect(plan.stop).toBe('target');
		expect(plan.groups.map((group) => group.files)).toStrictEqual([
			['s1.js', 's2.js'],
		]);
	});

	it('merges a src chunk with another src chunk rather than with a volatile package', () => {
		const keyed = (name: string, id: string) => ({
			...chunk(name),
			modules: { [`/repo/${id}`]: 1000 },
		});
		const g = graph([
			entry(['r1']),
			route('r1', ['pkg', 's1', 's2']),
			keyed('pkg', 'node_modules/@signozhq/ui/dist/a.js'),
			chunk('s1'),
			chunk('s2'),
		]);

		const plan = planTarget(buildModel(g, { p1: ['src/r1.ts'] }), {
			target: 4,
			chunkRenameRate: 0,
		});

		expect(plan.stop).toBe('target');
		expect(plan.groups.map((group) => group.files)).toStrictEqual([
			['s1.js', 's2.js'],
		]);
	});
});
