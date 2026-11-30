import {
	type Bitset,
	forEachBit,
	makeBitset,
	popcount,
	setBit,
} from './bitset';
import type { ChurnRate } from './churnRates';
import {
	CHUNK_RENAME_RATE,
	CHURN_WEIGHT,
	PLAN_GROUP_PREFIX,
	PLAN_PIVOTS,
	PLAN_TOP_K,
} from './constants';
import { MergeState } from './mergeState';
import { lockOf, nameGroups } from './planLock';
import type {
	ChunkModel,
	ChunkPlan,
	PlanLock,
	PlanOptions,
	PlanStop,
} from './types';

interface Search {
	target: number;
	topK: number;
	pivots: number;
	lambda: number;
}

interface Candidate {
	a: number;
	b: number;
	ratio: number;
}

/** Bytes one side adds to the other's pages, plus weighted churn, per over-target page that loads both. */
function pairScore(
	state: MergeState,
	a: number,
	b: number,
	overMask: Bitset,
	lambda: number,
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
	const churn = lambda ? lambda * state.churnCost(a, b) : 0;
	return (
		(state.groupSize[b] * onlyA + state.groupSize[a] * onlyB + churn) / both
	);
}

function scorePairs(
	state: MergeState,
	candidates: number[],
	overMask: Bitset,
	lambda: number,
): [number, number, number][] {
	const scored: [number, number, number][] = [];
	candidates.forEach((a, i) => {
		for (const b of candidates.slice(i + 1)) {
			const score = pairScore(state, a, b, overMask, lambda);
			if (score !== null) {
				scored.push([score, a, b]);
			}
		}
	});
	return scored.sort((x, y) => x[0] - y[0]);
}

/** Least waste and churn per request saved among the `topK` best-scored pairs that keep the graph acyclic. */
function bestMerge(
	state: MergeState,
	scored: [number, number, number][],
	{ target, topK, lambda }: Search,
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
			const churn = lambda ? lambda * state.churnCost(a, b) : 0;
			const ratio =
				(effect.waste + churn) / effect.benefit + effect.newOver * 1e12;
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
	search: Search,
): Candidate | null {
	const overMask = makeBitset(state.pageCount);
	over.forEach((p) => setBit(overMask, p));
	const tried = new Set<string>();
	let best: Candidate | null = null;
	for (const page of over) {
		if (tried.size >= search.pivots && best) {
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
				scorePairs(state, candidates, overMask, search.lambda),
				search,
			);
			if (found && (!best || found.ratio < best.ratio)) {
				best = found;
			}
		}
	}
	return best;
}

function logSurvival(
	model: ChunkModel,
	rate: ChurnRate | undefined,
	chunkRenameRate: number,
): number[] {
	return model.keys.map((keys) =>
		keys.reduce(
			(sum, key) => sum + Math.log(1 - Math.min(rate?.(key) ?? 0, 0.999)),
			Math.log(1 - chunkRenameRate),
		),
	);
}

/**
 * Greedily merges co-loaded lazy chunks until every targeted page makes at most
 * `target` requests, picking the merge with the fewest added bytes plus weighted
 * expected re-downloads per request saved. Dynamic entries are never merged, and no
 * merge may close a cycle. Groups inherit names from `lock`.
 */
export function planTarget(model: ChunkModel, options: PlanOptions): ChunkPlan {
	const {
		target,
		topK = PLAN_TOP_K,
		pivots = PLAN_PIVOTS,
		maxIterations = 5000,
		prefix = PLAN_GROUP_PREFIX,
		lock = null,
		rate,
		lambda = rate ? CHURN_WEIGHT : 0,
		chunkRenameRate = CHUNK_RENAME_RATE,
	} = options;
	const state = new MergeState(model, logSurvival(model, rate, chunkRenameRate));
	const search = { target, topK, pivots, lambda };
	let stop: PlanStop = 'maxIterations';
	let iterations = 0;
	for (; iterations < maxIterations; iterations++) {
		const over = overTarget(state, target);
		if (!over.length) {
			stop = 'target';
			break;
		}
		const merge = nextMerge(state, over, search);
		if (!merge) {
			stop = 'stuck';
			break;
		}
		state.merge(merge.a, merge.b);
	}
	const groups = planGroups(state, lock, prefix);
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
	lock: PlanLock | null,
	prefix: string,
): Pick<ChunkPlan, 'groups' | 'moduleGroup' | 'lock'> {
	const { keys, anchors } = state.model;
	const raw = state.groups();
	const named = raw.map((g) => ({
		keys: g.members.flatMap((i) => keys[i]),
		anchors: g.members.map((i) => anchors[i]),
	}));
	const names = nameGroups(named, lock, prefix);
	const groups = raw.map((g, k) => ({
		name: names[k],
		files: g.files,
		modules: g.modules,
	}));
	const moduleGroup = new Map<string, string>();
	for (const group of groups) {
		for (const id of group.modules) {
			moduleGroup.set(id, group.name);
		}
	}
	return {
		groups,
		moduleGroup,
		lock: lockOf(
			groups.map((g, k) => ({ name: g.name, anchors: named[k].anchors })),
		),
	};
}
