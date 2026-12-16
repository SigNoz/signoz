import { relativeId, resolveImports, staticClosure } from './buildModel';
import { STATIC_PAGES_MAX_FANOUT } from './constants';
import type { ChunkGraph, PageModules } from './types';

/**
 * Pages derived from the chunk graph. Each route chunk (a dynamic entry imported by first
 * load) starts a page, and every chain of nested dynamic entries, up to `depth` levels, is
 * one more page: a tab or drawer opens on top of the route, one at a time. A page lists the
 * modules of its chunks, the shape pages.json decodes to.
 */
export function staticPages(
	graph: ChunkGraph,
	depth: number,
	maxFanout = STATIC_PAGES_MAX_FANOUT,
): PageModules {
	const chunks = resolveImports(graph);
	const byName = new Map(chunks.map((c) => [c.fileName, c]));
	const initial = staticClosure(
		byName,
		chunks.filter((c) => c.isEntry).map((c) => c.fileName),
	);
	const routes = new Set(
		[...initial]
			.flatMap((file) => byName.get(file)?.dynamicImports ?? [])
			.filter((file) => !initial.has(file)),
	);

	const nested = (from: string): string[] => {
		const found = new Set<string>();
		for (const file of staticClosure(byName, [from])) {
			const entries = byName.get(file)?.dynamicImports ?? [];
			if (entries.length <= maxFanout) {
				entries.filter((e) => !initial.has(e)).forEach((e) => found.add(e));
			}
		}
		return [...found];
	};

	const pages: PageModules = {};
	const walk = (chain: string[]): void => {
		const next =
			chain.length <= depth
				? nested(chain[chain.length - 1]).filter((e) => !chain.includes(e))
				: [];
		if (!next.length) {
			pages[chain.join('>')] = chain.flatMap((file) =>
				Object.keys(byName.get(file)?.modules ?? {}).map((id) =>
					relativeId(graph.root, id),
				),
			);
		}
		next.forEach((entry) => walk([...chain, entry]));
	};
	routes.forEach((route) => walk([route]));
	return pages;
}
