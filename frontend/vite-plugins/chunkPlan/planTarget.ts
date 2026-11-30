import {
	type Bitset,
	forEachBit,
	makeBitset,
	popcount,
	setBit,
} from './bitset';
import { PLAN_GROUP_PREFIX } from './constants';
import { MergeState } from './mergeState';
import type { ChunkModel, ChunkPlan, PlanOptions, PlanStop } from './types';

interface Candidate {
	a: number;
	b: number;
	ratio: number;
}

/** Bytes one side adds to the other's pages, per over-target page that loads both. */
function pairScore(
	state: MergeState,
	a: number,
	b: number,
	overMask: Bitset,
): number | null {
	const aa = state.audience[a];
	const ab = state.audience[b];
	let onlyA = 0;
	let onlyB = 0;
	let both = 0;
	for (let w = 0; w < aa.length; w++) {
		onlyA += popcount(aa[w] & ~ab[w]);
		onlyB += popcount(ab[w] & ~aa[w]);
		both += popcount(aa[w] & ab[w] & overMask[w]);
	}
	if (!both) {
		return null;
	}
	return (state.groupSize[b] * onlyA + state.groupSize[a] * onlyB) / both;
}

function scorePairs(
	state: MergeState,
	candidates: number[],
	overMask: Bitset,
): [number, number, number][] {
	const scored: [number, number, number][] = [];
	candidates.forEach((a, i) => {
		for (const b of candidates.slice(i + 1)) {
			const score = pairScore(state, a, b, overMask);
			if (score !== null) {
				scored.push([score, a, b]);
			}
		}
	});
	return scored.sort((x, y) => x[0] - y[0]);
}

/** Least waste per request saved among the `topK` best-scored pairs that keep the graph acyclic. */
function bestMerge(
	state: MergeState,
	scored: [number, number, number][],
	target: number,
	topK: number,
): Candidate | null {
	let best: Candidate | null = null;
	let checked = 0;
	for (const [, a, b] of scored) {
		if (checked >= topK && best) {
			break;
		}
		if (state.createsCycle(a, b)) {
			continue;
		}
		const effect = state.evaluate(a, b, target);
		checked++;
		if (effect.benefit > 0) {
			const ratio = effect.waste / effect.benefit + effect.newOver * 1e12;
			if (!best || ratio < best.ratio) {
				best = { a, b, ratio };
			}
		}
	}
	return best;
}

function overTarget(state: MergeState, target: number): number[] {
	const over: number[] = [];
	state.requests.forEach((requests, p) => {
		if (state.targeted[p] && requests > target) {
			over.push(p);
		}
	});
	return over.sort((x, y) => state.requests[y] - state.requests[x]);
}

function nextMerge(
	state: MergeState,
	over: number[],
	{
		target,
		topK,
		pivots,
	}: Required<Pick<PlanOptions, 'target' | 'topK' | 'pivots'>>,
): Candidate | null {
	const overMask = makeBitset(state.pageCount);
	over.forEach((p) => setBit(overMask, p));
	const tried = new Set<string>();
	let best: Candidate | null = null;
	for (const page of over) {
		if (tried.size >= pivots && best) {
			break;
		}
		const candidates: number[] = [];
		forEachBit(state.pageSet[page], (g) => {
			if (state.mergeable[g]) {
				candidates.push(g);
			}
		});
		const key = candidates.join(',');
		if (!tried.has(key)) {
			tried.add(key);
			const found = bestMerge(
				state,
				scorePairs(state, candidates, overMask),
				target,
				topK,
			);
			if (found && (!best || found.ratio < best.ratio)) {
				best = found;
			}
		}
	}
	return best;
}

/**
 * Greedily merges co-loaded lazy chunks until every targeted page makes at most
 * `target` requests, picking the merge with the fewest added bytes per request saved.
 * Dynamic entries are never merged, and no merge may close a cycle.
 */
export function planTarget(model: ChunkModel, options: PlanOptions): ChunkPlan {
	const {
		target,
		topK = 48,
		pivots = 1,
		maxIterations = 5000,
		prefix = PLAN_GROUP_PREFIX,
	} = options;
	const state = new MergeState(model);
	let stop: PlanStop = 'maxIterations';
	let iterations = 0;
	for (; iterations < maxIterations; iterations++) {
		const over = overTarget(state, target);
		if (!over.length) {
			stop = 'target';
			break;
		}
		const merge = nextMerge(state, over, { target, topK, pivots });
		if (!merge) {
			stop = 'stuck';
			break;
		}
		state.merge(merge.a, merge.b);
	}
	const groups = planGroups(state, prefix);
	const requests: Record<string, number> = {};
	model.pages.forEach((page, p) => {
		if (page.named) {
			requests[page.name] = state.requests[p];
		}
	});
	return { ...groups, stop, iterations, requests };
}

function planGroups(
	state: MergeState,
	prefix: string,
): Pick<ChunkPlan, 'groups' | 'moduleGroup'> {
	const groups = state.groups(prefix);
	const moduleGroup = new Map<string, string>();
	for (const group of groups) {
		for (const id of group.modules) {
			moduleGroup.set(id, group.name);
		}
	}
	return { groups, moduleGroup };
}
