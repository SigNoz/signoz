import { type Bitset, makeBitset, orInto, setBit } from './bitset';

/** Post-order over `deps` from every live node, so a DAG propagates in one pass. */
export function postOrder(live: number[], deps: Set<number>[]): number[] {
	const order: number[] = [];
	const seen = new Uint8Array(deps.length);
	for (const root of live) {
		if (seen[root]) {
			continue;
		}
		seen[root] = 1;
		const stack: [number, number[], number][] = [[root, [...deps[root]], 0]];
		while (stack.length) {
			const top = stack[stack.length - 1];
			if (top[2] < top[1].length) {
				const next = top[1][top[2]++];
				if (!seen[next]) {
					seen[next] = 1;
					stack.push([next, [...deps[next]], 0]);
				}
			} else {
				order.push(top[0]);
				stack.pop();
			}
		}
	}
	return order;
}

/** Each live node's static closure, itself included; loops until stable when cycles exist. */
export function computeReach(live: number[], deps: Set<number>[]): Bitset[] {
	const n = deps.length;
	const order = postOrder(live, deps);
	const reach: Bitset[] = new Array(n);
	for (const g of live) {
		reach[g] = makeBitset(n);
		setBit(reach[g], g);
	}
	let changed = true;
	while (changed) {
		changed = false;
		for (const g of order) {
			for (const d of deps[g]) {
				changed = orInto(reach[g], reach[d]) || changed;
			}
		}
	}
	return reach;
}
