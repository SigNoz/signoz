import type { Rolldown } from 'vite';

import { chunkPlanChecks } from '../chunkPlanChecks';
import type { ChunkGraph, ChunkPlan, GraphChunk } from '../types';
import { outputChunk } from './bundleOutput';
import { chunk, entry, graph, ROOT, route } from './chunkPlanGraph';

const pass1 = graph([
	entry(['r']),
	route('r', ['a', 'b']),
	chunk('a'),
	chunk('b'),
]);

const MODULES = [`${ROOT}/src/a.ts`, `${ROOT}/src/b.ts`];

const plan: ChunkPlan = {
	groups: [{ name: 'pm-a', files: ['a.js', 'b.js'], modules: MODULES }],
	moduleGroup: new Map(MODULES.map((id) => [id, 'pm-a'])),
	stop: 'target',
	iterations: 1,
	requests: { p: 3 },
};

const merged = (imports: string[] = []): GraphChunk =>
	chunk('pm-a', { modules: MODULES, imports });

const pass2 = (group: GraphChunk): ChunkGraph =>
	graph([entry(['r']), route('r', ['pm-a']), group]);

function run(
	output: ChunkGraph,
	stop: ChunkPlan['stop'] = 'target',
): { info: jest.Mock; warn: jest.Mock } {
	const context = {
		info: jest.fn(),
		warn: jest.fn(),
		error: (message: string): never => {
			throw new Error(message);
		},
	};
	const { buildStart, writeBundle } = chunkPlanChecks({
		root: ROOT,
		pass1,
		plan: { ...plan, stop },
		pages: { p: ['src/r.ts'] },
	});
	const bundle: Rolldown.OutputBundle = Object.fromEntries(
		output.chunks.map((c) => [c.fileName, outputChunk(c)]),
	);
	Reflect.apply(buildStart as () => void, context, []);
	Reflect.apply(writeBundle as () => void, context, [{}, bundle]);
	return context;
}

describe('chunkPlanChecks', () => {
	it('reports the plan and the requests of a build that matches it', () => {
		const { info, warn } = run(pass2(merged()));

		expect(info.mock.calls).toStrictEqual([
			['chunk plan: 2 lazy chunks merged into 1 groups (target 90, target)'],
			['chunk plan: pass 2 matches the plan; at most 3 requests per page'],
		]);
		expect(warn).not.toHaveBeenCalled();
	});

	it('warns when the planner stopped before the target', () => {
		const { warn } = run(pass2(merged()), 'stuck');

		expect(warn).toHaveBeenCalledWith(
			'chunk plan: stopped (stuck) before every page reached 90 requests',
		);
	});

	it('warns about a page over the request budget', () => {
		const extra = Array.from({ length: 100 }, (_, i) => chunk(`x${i}`));
		const output = graph([
			entry(['r']),
			route('r', ['pm-a', ...extra.map((c) => c.name)]),
			merged(),
			...extra,
		]);

		expect(run(output).warn).toHaveBeenCalledWith(
			'chunk plan: pages over 91 requests: p 103',
		);
	});

	it('fails a build that does not match the plan', () => {
		expect(() => run(pass1)).toThrow('pm-a is split across a.js and b.js');
	});

	it('fails a build with a planned chunk in an import cycle', () => {
		expect(() => run(pass2(merged(['r'])))).toThrow(
			'planned chunks are in import cycles:\npm-a.js -> r.js',
		);
	});
});
