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
import type { ChunkModel, PlanGroup } from './types';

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

	constructor(model: ChunkModel) {
		const n = model.nodes.length;
		this.model = model;
		this.pageCount = model.pages.length;
		this.parent = Int32Array.from({ length: n }, (_, i) => i);
		this.live = new Uint8Array(n).fill(1);
		this.groupSize = model.size.slice();
		this.groupCss = model.css.slice();
		this.groupDeps = model.deps.map((s) => new Set(s));
		this.members = Array.from({ length: n }, (_, i) => [i]);
		this.mergeable = model.nodes.map((c) => !c.isDynamicEntry);
		this.weight = model.pages.map((p) => p.weight);
		this.targeted = model.pages.map((p) => p.targeted);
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
		const sharedCss = this.groupCss[a] > 0 && this.groupCss[b] > 0 ? 1 : 0;
		this.groupCss[a] += this.groupCss[b] - sharedCss;
		for (const d of this.groupDeps[b]) {
			this.groupDeps[a].add(d);
		}
		this.recompute();
	}

	/** Groups of two or more chunks, named in the order of their first file. */
	groups(prefix: string): PlanGroup[] {
		const { nodes } = this.model;
		const files = this.members
			.filter((m, g): m is number[] => !!this.live[g] && !!m && m.length > 1)
			.map((m) => m.map((i) => nodes[i].fileName).sort());
		files.sort((x, y) => (x[0] < y[0] ? -1 : 1));
		const byFile = new Map(nodes.map((c) => [c.fileName, c]));
		return files.map((list, k) => ({
			name: `${prefix}${k}`,
			files: list,
			modules: list.flatMap((f) => Object.keys(byFile.get(f)?.modules ?? {})),
		}));
	}
}
