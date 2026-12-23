import { buildModel } from '../buildModel';
import { MergeState } from '../mergeState';
import { chunk, entry, graph, route } from './chunkPlanGraph';

const [A, B, C, D, E] = [2, 3, 4, 5, 6];

describe('MergeState churn cost', () => {
	it.each([
		['size, but not the pages that load it', A, E, [A, C]],
		['audience of a dependency', A, B, [C, D]],
	])(
		'is recomputed after a merge changes a group: its %s',
		(_label, into, from, pair) => {
			const model = buildModel(
				graph([
					entry(['r1', 'r2']),
					route('r1', ['a', 'c', 'e']),
					route('r2', ['b', 'c']),
					chunk('a', { size: 100 }),
					chunk('b', { size: 200, imports: ['d'] }),
					chunk('c', { size: 300 }),
					chunk('d', { size: 400 }),
					chunk('e', { size: 500 }),
				]),
				{ p1: ['src/r1.ts'], p2: ['src/r2.ts'] },
			);
			const survival = model.nodes.map(() => Math.log(0.9));
			const asked = new MergeState(model, survival);
			const before = asked.churnCost(pair[0], pair[1]);

			asked.merge(into, from);
			const fresh = new MergeState(model, survival);
			fresh.merge(into, from);

			const after = asked.churnCost(pair[0], pair[1]);
			expect(after).toBe(fresh.churnCost(pair[0], pair[1]));
			expect(after).not.toBe(before);
		},
	);
});
