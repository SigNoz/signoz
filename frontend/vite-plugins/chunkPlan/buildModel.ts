import { moduleKey } from './churnRates';
import { DYNAMIC_AUDIENCE, PAGES_AUDIENCE } from './constants';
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

/** Chunks with their import specifiers resolved to file names through the import map. */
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
	const resolveAll = (specs: string[]): string[] =>
		specs.map(resolve).filter((f): f is string => f !== null);
	return graph.chunks.map((c) => ({
		...c,
		imports: resolveAll(c.imports),
		dynamicImports: resolveAll(c.dynamicImports),
	}));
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
	const ownSheets = nodes.map((c) => c.css.filter((f) => !initialCss.has(f)));
	const size = nodes.map(
		(c, i) =>
			c.codeLength +
			ownSheets[i].reduce((sum, f) => sum + (cssSize.get(f) ?? 0), 0),
	);
	const deps = nodes.map(
		(c) =>
			new Set(
				c.imports.filter((f) => index.has(f)).map((f) => index.get(f) as number),
			),
	);

	const keys = nodes.map((c) =>
		Object.keys(c.modules).map((id) => moduleKey(relativeId(graph.root, id))),
	);
	const anchors = nodes.map((c, i) => {
		const lengths = Object.values(c.modules);
		let best = 0;
		lengths.forEach((length, j) => {
			if (
				length > lengths[best] ||
				(length === lengths[best] && keys[i][j] < keys[i][best])
			) {
				best = j;
			}
		});
		return keys[i][best] ?? c.fileName;
	});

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
		css: ownSheets.map((files) => files.length),
		deps,
		pages: [...named, ...dynamic],
		firstRequests: initial.size + initialCss.size,
		keys,
		anchors,
	};
}
