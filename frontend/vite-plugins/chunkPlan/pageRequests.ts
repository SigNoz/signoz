import type { Bitset } from './bitset';
import { forEachBit, makeBitset, orInto } from './bitset';
import { computeReach } from './reachability';
import type { ChunkModel } from './types';

/** Requests each named page makes on the model's graph, first load included. */
export function pageRequests(model: ChunkModel): Record<string, number> {
	const n = model.nodes.length;
	const live = model.nodes.map((_, i) => i);
	const reach = computeReach(live, model.deps);
	const requests: Record<string, number> = {};
	for (const page of model.pages.filter((p) => p.named)) {
		const loaded: Bitset = makeBitset(n);
		page.starts.forEach((s) => orInto(loaded, reach[s]));
		let chunks = 0;
		const sheets = new Set<string>();
		forEachBit(loaded, (g) => {
			chunks++;
			model.sheets[g].forEach((file) => sheets.add(file));
		});
		requests[page.name] = model.firstRequests + chunks + sheets.size;
	}
	return requests;
}
