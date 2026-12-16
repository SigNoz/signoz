import type { ChurnRate } from './churnRates';
import type { PlanLock } from './planLock';

export interface GraphChunk {
	fileName: string;
	isEntry: boolean;
	isDynamicEntry: boolean;
	imports: string[];
	dynamicImports: string[];
	css: string[];
	/** Module id to rendered length. */
	modules: Record<string, number>;
	codeLength: number;
}

export interface GraphAsset {
	fileName: string;
	size: number;
}

export interface ChunkGraph {
	/** Absolute directory the module ids are resolved against (the frontend root). */
	root: string;
	importMap: Record<string, string> | null;
	chunks: GraphChunk[];
	assets: GraphAsset[];
}

/** Page name to the module ids it loads, relative to the frontend root. */
export type PageModules = Record<string, string[]>;

export interface ModelPage {
	name: string;
	/** Indices of the lazy chunks that hold one of the page's modules. */
	starts: number[];
	weight: number;
	/** Named pages come from pages.json or the static page model; the rest are dynamic entries. */
	named: boolean;
	targeted: boolean;
}

export interface ChunkModel {
	/** Lazy chunks: everything outside the static closure of the entries. */
	nodes: GraphChunk[];
	/** Raw size of each lazy chunk plus the CSS only it brings. */
	size: number[];
	/** CSS files each lazy chunk adds beyond first load. */
	css: number[];
	/** Static imports between lazy chunks, as node indices. */
	deps: Set<number>[];
	pages: ModelPage[];
	/** First-load requests: entry closure chunks and their CSS. */
	firstRequests: number;
	/** Stable keys of each lazy chunk's modules (see moduleKey). */
	keys: string[][];
	/** Key of each lazy chunk's largest module. */
	anchors: string[];
}

export interface ModelOptions {
	pageWeight?: number;
	/** Weight of a dynamic entry imported from first load (a route). */
	routeWeight?: number;
	/** Weight of a dynamic entry imported from a lazy chunk (tab, drawer, modal). */
	nestedWeight?: number;
	/** Whether dynamic-entry pages must also reach the target. */
	dynamicTargeted?: boolean;
}

export interface PlanOptions {
	target: number;
	/** Candidate merges evaluated exactly per iteration. */
	topK?: number;
	/** Over-target pages whose chunks are searched per iteration. */
	pivots?: number;
	maxIterations?: number;
	prefix?: string;
	/** Previous plan: groups inherit its names. */
	lock?: PlanLock | null;
	/** Per-release change probability of a module key. */
	rate?: ChurnRate;
	/** Weight of expected re-downloaded bytes per release against added bytes per load. */
	lambda?: number;
	/** Chance a chunk is renamed in a release with no module change (export or import lists). */
	chunkRenameRate?: number;
}

export type { PlanLock };

export interface PlanGroup {
	name: string;
	files: string[];
	modules: string[];
}

export type PlanStop = 'target' | 'stuck' | 'maxIterations';

export interface ChunkPlan {
	groups: PlanGroup[];
	moduleGroup: Map<string, string>;
	stop: PlanStop;
	iterations: number;
	/** Requests of each named page after the plan, first load included. */
	requests: Record<string, number>;
	lock: PlanLock;
}
