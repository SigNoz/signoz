import { hasBit } from './bitset';
import { DYNAMIC_AUDIENCE, PAGES_AUDIENCE } from './constants';
import { moduleKey } from './moduleKey';
import { computeReach } from './reachability';
import type {
	ChunkGraph,
	ChunkModel,
	GraphChunk,
	ModelOptions,
	ModelPage,
	PageModules,
} from './types';

/** Module id relative to the frontend root, without the virtual-module prefix. */
export function relativeId(root: string, id: string): string {
	const prefix = root.endsWith('/') ? root : `${root}/`;
	return (id.startsWith(prefix) ? id.slice(prefix.length) : id).replace(
		/^\0/,
		'',
	);
}

const EXTERNAL_URL = /^[a-z][a-z\d+.-]*:/i;

/**
 * Chunks with their import specifiers resolved to file names through the import map.
 * Throws on one that matches no chunk: dropping it would hide requests from the plan.
 */
export function resolveImports(graph: ChunkGraph): GraphChunk[] {
	const names = new Set(graph.chunks.map((c) => c.fileName));
	const map = graph.importMap ?? {};
	const resolve = (spec: string): string | null => {
		if (names.has(spec)) {
			return spec;
		}
		for (const key of [spec, `./${spec}`, spec.replace(/^\.\//, '')]) {
			const target = map[key]?.replace(/^\.\//, '');
			if (target && names.has(target)) {
				return target;
			}
		}
		return null;
	};
	const unresolved = new Set<string>();
	const resolveAll = (specs: string[]): string[] =>
		specs.flatMap((spec) => {
			const file = resolve(spec);
			if (file === null && !EXTERNAL_URL.test(spec)) {
				unresolved.add(spec);
			}
			return file ?? [];
		});
	const chunks = graph.chunks.map((c) => ({
		...c,
		imports: resolveAll(c.imports),
		dynamicImports: resolveAll(c.dynamicImports),
	}));
	if (unresolved.size) {
		throw new Error(
			`chunk plan: ${unresolved.size} imports match no chunk: ${[...unresolved].slice(0, 10).join(', ')}`,
		);
	}
	return chunks;
}

/** Files reachable from `from` through static imports, `from` included. */
export function staticClosure(
	byName: Map<string, GraphChunk>,
	from: string[],
): Set<string> {
	const seen = new Set<string>();
	const stack = [...from];
	while (stack.length) {
		const file = stack.pop() as string;
		if (!seen.has(file)) {
			seen.add(file);
			stack.push(...(byName.get(file)?.imports ?? []));
		}
	}
	return seen;
}

/**
 * CSS files each lazy chunk adds beyond first load. Vite lists a stylesheet on the chunk
 * that owns it and on chunks importing that one, so only the innermost chunk keeps it.
 */
function lazySheets(
	nodes: GraphChunk[],
	deps: Set<number>[],
	initialCss: Set<string>,
): string[][] {
	const reach = computeReach(
		nodes.map((_, i) => i),
		deps,
	);
	const owners = new Map<string, number[]>();
	nodes.forEach((c, i) => {
		for (const file of c.css) {
			owners.set(file, [...(owners.get(file) ?? []), i]);
		}
	});
	const ownedBelow = (file: string, i: number): boolean =>
		(owners.get(file) ?? []).some(
			(j) => j !== i && hasBit(reach[i], j) && !(hasBit(reach[j], i) && i < j),
		);
	return nodes.map((c, i) =>
		c.css.filter((file) => !initialCss.has(file) && !ownedBelow(file, i)),
	);
}

function namedPages(
	pages: PageModules,
	moduleNode: Map<string, number>,
	weight: number,
): ModelPage[] {
	return Object.entries(pages).map(([name, modules]) => {
		const starts = new Set<number>();
		for (const id of modules) {
			const node = moduleNode.get(id.replace(/^\.\//, ''));
			if (node !== undefined) {
				starts.add(node);
			}
		}
		return { name, starts: [...starts], weight, named: true, targeted: true };
	});
}

/**
 * Lazy chunk graph with its pages. First-load chunks are fixed and never merged.
 * When no named page maps onto a lazy chunk, every dynamic entry carries the target.
 */
export function buildModel(
	graph: ChunkGraph,
	pages: PageModules = {},
	options: ModelOptions = PAGES_AUDIENCE,
): ChunkModel {
	const chunks = resolveImports(graph);
	const byName = new Map(chunks.map((c) => [c.fileName, c]));
	const initial = staticClosure(
		byName,
		chunks.filter((c) => c.isEntry).map((c) => c.fileName),
	);
	const initialChunks = chunks.filter((c) => initial.has(c.fileName));
	const initialCss = new Set(initialChunks.flatMap((c) => c.css));
	const cssSize = new Map(graph.assets.map((a) => [a.fileName, a.size]));

	const nodes = chunks.filter((c) => !initial.has(c.fileName));
	const index = new Map(nodes.map((c, i) => [c.fileName, i]));
	const deps = nodes.map(
		(c) =>
			new Set(
				c.imports.filter((f) => index.has(f)).map((f) => index.get(f) as number),
			),
	);

	const sheets = lazySheets(nodes, deps, initialCss);
	const size = nodes.map(
		(c, i) =>
			c.codeLength + sheets[i].reduce((sum, f) => sum + (cssSize.get(f) ?? 0), 0),
	);

	const keys = nodes.map((c) =>
		Object.keys(c.modules).map((id) => moduleKey(relativeId(graph.root, id))),
	);
	const moduleNode = new Map<string, number>();
	nodes.forEach((c, i) => {
		for (const id of Object.keys(c.modules)) {
			moduleNode.set(relativeId(graph.root, id), i);
		}
	});

	const named = namedPages(pages, moduleNode, options.pageWeight ?? 1);
	const audience = named.some((p) => p.starts.length)
		? options
		: DYNAMIC_AUDIENCE;
	const routes = new Set(initialChunks.flatMap((c) => c.dynamicImports));
	const dynamic: ModelPage[] = [];
	nodes.forEach((c, i) => {
		if (c.isDynamicEntry) {
			dynamic.push({
				name: `dyn:${c.fileName}`,
				starts: [i],
				weight: routes.has(c.fileName)
					? (audience.routeWeight ?? 1)
					: (audience.nestedWeight ?? 1),
				named: false,
				targeted: audience.dynamicTargeted ?? true,
			});
		}
	});

	return {
		nodes,
		size,
		sheets,
		deps,
		pages: [...named, ...dynamic],
		firstRequests: initial.size + initialCss.size,
		keys,
	};
}
