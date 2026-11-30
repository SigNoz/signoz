import { buildModel } from '../chunkPlan/buildModel';
import { nameGroups } from '../chunkPlan/planLock';
import { planTarget } from '../chunkPlan/planTarget';
import { chunk, entry, graph, route } from './chunkPlanGraph';

const PAGES = { p1: ['src/r1.ts'], p2: ['src/r2.ts'] };

function sharedGraph(shared: string[]): ReturnType<typeof graph> {
	return graph([
		entry(['r1', 'r2']),
		route('r1', shared),
		route('r2', shared),
		...shared.map((s) => chunk(s)),
	]);
}

describe('nameGroups', () => {
	it('gives each group the lock name it shares the most modules with', () => {
		const names = nameGroups(
			[
				{ keys: ['a', 'b'], anchors: ['a'] },
				{ keys: ['c', 'd', 'b'], anchors: ['c'] },
			],
			{ groups: { 'pm-old1': ['c', 'd'], 'pm-old2': ['a'] } },
			'pm-',
		);

		expect(names).toStrictEqual(['pm-old2', 'pm-old1']);
	});

	it('names groups without a lock match from their members, the same on every run', () => {
		const groups = [
			{ keys: ['a', 'b'], anchors: ['a'] },
			{ keys: ['c'], anchors: ['c'] },
		];
		const lock = { groups: { 'pm-old': ['a'] } };

		const first = nameGroups(groups, lock, 'pm-');

		expect(first[0]).toBe('pm-old');
		expect(first[1]).toMatch(/^pm-[0-9a-f]{8}$/);
		expect(nameGroups(groups, lock, 'pm-')).toStrictEqual(first);
		expect(nameGroups([groups[1]], null, 'pm-')).toStrictEqual([first[1]]);
	});
});

describe('planTarget with a lock', () => {
	it('keeps the lock names and reaches the target when a release adds a shared chunk', () => {
		const before = planTarget(
			buildModel(sharedGraph(['s1', 's2', 's3', 's4', 's5']), PAGES),
			{ target: 4 },
		);

		const after = planTarget(
			buildModel(sharedGraph(['s1', 's2', 's3', 's4', 's5', 's6']), PAGES),
			{ target: 4, lock: before.lock },
		);

		expect(after.stop).toBe('target');
		expect(after.requests).toStrictEqual({ p1: 4, p2: 4 });
		expect(after.groups.map((g) => g.name)).toStrictEqual(
			before.groups.map((g) => g.name),
		);
	});

	it('returns its own lock unchanged when planned again from it', () => {
		const model = buildModel(sharedGraph(['s1', 's2', 's3', 's4']), PAGES);
		const first = planTarget(model, { target: 3 });

		const second = planTarget(model, { target: 3, lock: first.lock });

		expect(second.lock).toStrictEqual(first.lock);
		expect(second.groups).toStrictEqual(first.groups);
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
});
