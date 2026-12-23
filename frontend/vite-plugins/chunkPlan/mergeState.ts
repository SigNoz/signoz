import {
	type Bitset,
	forEachBit,
	forEachBitAndNot,
	hasBit,
	makeBitset,
	setBit,
	unionOf,
} from './bitset';
import { computeReach } from './reachability';
import type { ChunkModel } from './types';

export interface StateGroup {
	members: number[];
	files: string[];
	modules: string[];
}

export interface MergeEffect {
	/** Weighted bytes the merge adds to pages that did not load all of it. */
	waste: number;
	/** Requests above the target removed across targeted pages. */
	benefit: number;
	/** Targeted pages pushed from at or under the target to over it. */
	newOver: number;
}

/** Union-find over lazy chunks, with each group's closure and the pages that load it. */
export class MergeState {
	readonly model: ChunkModel;

	readonly pageCount: number;

	readonly mergeable: boolean[];

	readonly weight: number[];

	readonly targeted: boolean[];

	private readonly parent: Int32Array;

	readonly live: Uint8Array;

	readonly groupSize: number[];

	readonly groupCss: number[];

	private readonly groupDeps: Set<number>[];

	readonly members: (number[] | null)[];

	reach: Bitset[] = [];

	pageSet: Bitset[] = [];

	requests: Float64Array = new Float64Array(0);

	/** Pages that load each live group. */
	audience: Bitset[] = [];

	/** Log of the chance that no release-level change renames each group. */
	readonly logSurvival: number[];

	/** `churnCost` of each pair, NaN until asked for and after either group changes. */
	private readonly churn: Float64Array;

	constructor(model: ChunkModel, logSurvival?: number[]) {
		const n = model.nodes.length;
		this.model = model;
		this.pageCount = model.pages.length;
		this.parent = Int32Array.from({ length: n }, (_, i) => i);
		this.live = new Uint8Array(n).fill(1);
		this.groupSize = model.size.slice();
		this.groupCss = model.sheets.map((files) => files.length);
		this.groupDeps = model.deps.map((s) => new Set(s));
		this.members = Array.from({ length: n }, (_, i) => [i]);
		this.mergeable = model.nodes.map((c) => !c.isDynamicEntry);
		this.weight = model.pages.map((p) => p.weight);
		this.targeted = model.pages.map((p) => p.targeted);
		this.logSurvival = logSurvival?.slice() ?? new Array(n).fill(0);
		this.churn = new Float64Array(n * n).fill(NaN);
		this.recompute();
	}

	find(node: number): number {
		let i = node;
		while (this.parent[i] !== i) {
			this.parent[i] = this.parent[this.parent[i]];
			i = this.parent[i];
		}
		return i;
	}

	private liveGroups(): number[] {
		const live: number[] = [];
		this.live.forEach((alive, g) => alive && live.push(g));
		return live;
	}

	private recompute(): void {
		const live = this.liveGroups();
		for (const g of live) {
			const roots = new Set<number>();
			for (const d of this.groupDeps[g]) {
				const r = this.find(d);
				if (r !== g) {
					roots.add(r);
				}
			}
			this.groupDeps[g] = roots;
		}
		const reach = computeReach(live, this.groupDeps);
		this.reach = reach;
		const n = this.parent.length;
		this.pageSet = this.model.pages.map((page) => {
			const bits = makeBitset(n);
			for (const s of page.starts) {
				const closure = reach[this.find(s)];
				closure.forEach((word, w) => {
					bits[w] |= word;
				});
			}
			return bits;
		});
		const previous = this.audience;
		this.audience = new Array(n);
		for (const g of live) {
			this.audience[g] = makeBitset(this.pageCount);
		}
		this.requests = new Float64Array(this.pageCount);
		this.pageSet.forEach((bits, p) => {
			let requests = this.model.firstRequests;
			forEachBit(bits, (g) => {
				requests += 1 + this.groupCss[g];
				setBit(this.audience[g], p);
			});
			this.requests[p] = requests;
		});
		for (const g of live) {
			if (previous[g]?.some((word, w) => word !== this.audience[g][w])) {
				this.forgetChurn(g);
			}
		}
	}

	private forgetChurn(group: number): void {
		const n = this.parent.length;
		this.churn.fill(NaN, group * n, (group + 1) * n);
		for (let i = group; i < this.churn.length; i += n) {
			this.churn[i] = NaN;
		}
	}

	/** Whether merging `a` and `b` closes a cycle through another group. */
	createsCycle(a: number, b: number): boolean {
		const through = (from: number, to: number): boolean =>
			[...this.groupDeps[from]].some((d) => d !== to && hasBit(this.reach[d], to));
		return through(a, b) || through(b, a);
	}

	/** Exact effect of merging: every page loading either group then loads both closures. */
	evaluate(a: number, b: number, target: number): MergeEffect {
		const merged = unionOf(this.reach[a], this.reach[b]);
		const loaders = unionOf(this.audience[a], this.audience[b]);
		// Merged chunks fold their main CSS files into one.
		const sharedCss = this.groupCss[a] > 0 && this.groupCss[b] > 0 ? 1 : 0;
		const effect: MergeEffect = { waste: 0, benefit: 0, newOver: 0 };
		forEachBit(loaders, (p) => {
			let addedBytes = 0;
			let addedRequests = 0;
			forEachBitAndNot(merged, this.pageSet[p], (g) => {
				addedBytes += this.groupSize[g];
				addedRequests += 1 + this.groupCss[g];
			});
			effect.waste += this.weight[p] * addedBytes;
			if (!this.targeted[p]) {
				return;
			}
			const before = this.requests[p];
			const after = before + addedRequests - 1 - sharedCss;
			effect.benefit += Math.max(0, before - target) - Math.max(0, after - target);
			if (before <= target && after > target) {
				effect.newOver++;
			}
		});
		return effect;
	}

	merge(a: number, b: number): void {
		this.parent[b] = a;
		this.live[b] = 0;
		(this.members[a] as number[]).push(...(this.members[b] as number[]));
		this.members[b] = null;
		this.groupSize[a] += this.groupSize[b];
		this.logSurvival[a] += this.logSurvival[b];
		const sharedCss = this.groupCss[a] > 0 && this.groupCss[b] > 0 ? 1 : 0;
		this.groupCss[a] += this.groupCss[b] - sharedCss;
		for (const d of this.groupDeps[b]) {
			this.groupDeps[a].add(d);
		}
		this.forgetChurn(a);
		this.recompute();
	}

	/**
	 * Expected bytes re-downloaded per release that merging `a` and `b` adds, weighed over the pages
	 * that load either: one renamed member renames the merged file for all of them.
	 */
	churnCost(a: number, b: number): number {
		const key = a * this.parent.length + b;
		if (Number.isNaN(this.churn[key])) {
			this.churn[key] = this.computeChurnCost(a, b);
		}
		return this.churn[key];
	}

	private computeChurnCost(a: number, b: number): number {
		const pa = 1 - Math.exp(this.logSurvival[a]);
		const pb = 1 - Math.exp(this.logSurvival[b]);
		const merged =
			(1 - Math.exp(this.logSurvival[a] + this.logSurvival[b])) *
			(this.groupSize[a] + this.groupSize[b]);
		const ownA = pa * this.groupSize[a];
		const ownB = pb * this.groupSize[b];
		let cost = 0;
		forEachBit(unionOf(this.audience[a], this.audience[b]), (p) => {
			const loadsA = hasBit(this.audience[a], p);
			const loadsB = hasBit(this.audience[b], p);
			cost +=
				this.weight[p] * (merged - (loadsA ? ownA : 0) - (loadsB ? ownB : 0));
		});
		return cost;
	}

	/** Groups of two or more chunks, in the order of their first file. */
	groups(): StateGroup[] {
		const { nodes } = this.model;
		return this.members
			.filter((m, g): m is number[] => !!this.live[g] && !!m && m.length > 1)
			.map((m) => {
				const members = [...m].sort((x, y) => x - y);
				const files = members.map((i) => nodes[i].fileName).sort();
				const modules = members.flatMap((i) => Object.keys(nodes[i].modules));
				return { members, files, modules };
			})
			.sort((x, y) => (x.files[0] < y.files[0] ? -1 : 1));
	}
}
