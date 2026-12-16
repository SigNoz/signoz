import { buildModel } from '../chunkPlan/buildModel';
import { planTarget } from '../chunkPlan/planTarget';
import { staticPages } from '../chunkPlan/staticPages';
import { chunk, entry, graph, ROOT, route } from './chunkPlanGraph';

const lazy = (
	name: string,
	dynamicImports: string[] = [],
	imports: string[] = [],
) => chunk(name, { dynamicEntry: true, imports, dynamicImports });

const npm = (
	name: string,
	dynamicImports: string[] = [],
	extra: string[] = [],
) =>
	chunk(name, {
		dynamicEntry: true,
		dynamicImports,
		modules: [`${ROOT}/node_modules/lib/${name}.js`, ...extra],
	});

describe('staticPages', () => {
	it('starts one page per route chunk', () => {
		const g = graph([entry(['r1', 'r2']), route('r1', []), route('r2', [])]);

		expect(staticPages(g, 2)).toStrictEqual({
			'r1.js': ['src/r1.ts'],
			'r2.js': ['src/r2.ts'],
		});
	});

	it('adds one page per nested dynamic entry, found through the static closure', () => {
		const g = graph([
			entry(['r1']),
			route('r1', ['shared']),
			chunk('shared', { dynamicImports: ['tab1', 'tab2'] }),
			lazy('tab1'),
			lazy('tab2'),
		]);

		expect(Object.keys(staticPages(g, 1))).toStrictEqual([
			'r1.js>tab1.js',
			'r1.js>tab2.js',
		]);
	});

	it('follows nested entries to the given depth', () => {
		const g = graph([
			entry(['r1']),
			lazy('r1', ['tab']),
			lazy('tab', ['drawer']),
			lazy('drawer'),
		]);

		expect(Object.keys(staticPages(g, 0))).toStrictEqual(['r1.js']);
		expect(Object.keys(staticPages(g, 1))).toStrictEqual(['r1.js>tab.js']);
		expect(Object.keys(staticPages(g, 2))).toStrictEqual([
			'r1.js>tab.js>drawer.js',
		]);
	});

	it('pairs a route with a route it imports dynamically', () => {
		const g = graph([entry(['r1', 'r2']), lazy('r1', ['r2']), lazy('r2')]);

		expect(Object.keys(staticPages(g, 1))).toStrictEqual([
			'r1.js>r2.js',
			'r2.js',
		]);
	});

	it('treats a chunk with more dynamic imports than the fan-out limit as a lookup', () => {
		const g = graph([
			entry(['r1']),
			lazy('r1', ['a', 'b', 'c']),
			lazy('a'),
			lazy('b'),
			lazy('c'),
		]);

		expect(Object.keys(staticPages(g, 1, { maxFanout: 2 }))).toStrictEqual([
			'r1.js',
		]);
		expect(Object.keys(staticPages(g, 1, { maxFanout: 3 }))).toHaveLength(3);
	});

	it('plans merges for a route and its tab that load together', () => {
		const route1 = ['s1', 's2', 's3', 's4', 's5'];
		const tab = ['u1', 'u2', 'u3', 'u4', 'u5'];
		const g = graph([
			entry(['r1']),
			lazy('r1', ['tab'], route1),
			lazy('tab', [], tab),
			...[...route1, ...tab].map((name) => chunk(name)),
		]);

		const dynamic = planTarget(buildModel(g, {}), { target: 8 });
		const plan = planTarget(buildModel(g, staticPages(g, 1)), { target: 8 });

		expect(dynamic.groups).toStrictEqual([]);
		expect(plan.stop).toBe('target');
		expect(plan.requests['r1.js>tab.js']).toBeLessThanOrEqual(8);
	});

	describe('npm chunks', () => {
		const g = graph([
			entry(['r1']),
			lazy('r1', ['tab', 'highlight']),
			lazy('tab', ['drawer']),
			lazy('drawer'),
			npm('highlight', ['locale']),
			npm('locale'),
		]);

		it('does not follow nested entries into chunks of npm code only', () => {
			expect(Object.keys(staticPages(g, 2))).toStrictEqual([
				'r1.js>tab.js>drawer.js',
			]);
			expect(Object.keys(staticPages(g, 1))).toStrictEqual(['r1.js>tab.js']);
		});

		it('follows them when the filter is off', () => {
			expect(Object.keys(staticPages(g, 1, { skipNpm: false }))).toStrictEqual([
				'r1.js>tab.js',
				'r1.js>highlight.js',
			]);
			expect(Object.keys(staticPages(g, 2, { skipNpm: false }))).toStrictEqual([
				'r1.js>tab.js>drawer.js',
				'r1.js>highlight.js>locale.js',
			]);
		});

		it('keeps a page whose nested entries are all npm chunks', () => {
			const only = graph([
				entry(['r1']),
				lazy('r1', ['highlight']),
				npm('highlight'),
			]);

			expect(Object.keys(staticPages(only, 1))).toStrictEqual(['r1.js']);
		});

		it('treats virtual helper modules as npm code', () => {
			const helper = graph([
				entry(['r1']),
				lazy('r1', ['highlight']),
				npm('highlight', [], ['\0vite/preload-helper.js']),
			]);

			expect(Object.keys(staticPages(helper, 1))).toStrictEqual(['r1.js']);
		});

		it('does not treat a chunk of virtual helpers only as npm code', () => {
			const helper = graph([
				entry(['r1']),
				lazy('r1', ['tab']),
				chunk('tab', { dynamicEntry: true, modules: ['\0vite/helper.js'] }),
			]);

			expect(Object.keys(staticPages(helper, 1))).toStrictEqual(['r1.js>tab.js']);
		});

		it('does not treat a chunk that mixes npm and app modules as npm code', () => {
			const mixed = graph([
				entry(['r1']),
				lazy('r1', ['tab']),
				npm('tab', [], [`${ROOT}/src/tab.ts`]),
			]);

			expect(Object.keys(staticPages(mixed, 1))).toStrictEqual(['r1.js>tab.js']);
		});

		it('does not skip a route that is a chunk of npm code', () => {
			const lib = graph([entry(['lib']), npm('lib')]);

			expect(Object.keys(staticPages(lib, 1))).toStrictEqual(['lib.js']);
		});
	});
});
