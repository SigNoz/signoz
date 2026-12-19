import { relativeId, resolveImports, staticClosure } from './buildModel';
import { STATIC_PAGES_MAX_FANOUT, STATIC_PAGES_SKIP_NPM } from './constants';
import { isNpmChunk } from './npmChunk';
import type { ChunkGraph, GraphChunk, PageModules } from './types';

export interface StaticPagesOptions {
	maxFanout?: number;
	/** Do not follow nested dynamic imports into chunks of npm package code only. */
	skipNpm?: boolean;
}

/**
 * Pages derived from the chunk graph. Each route chunk (a dynamic entry imported by first
 * load) starts a page, and every chain of nested dynamic entries, up to `depth` levels, is
 * one more page: a tab or drawer opens on top of the route, one at a time. A page lists the
 * modules of its chunks.
 */
export function staticPages(
	graph: ChunkGraph,
	depth: number,
	{
		maxFanout = STATIC_PAGES_MAX_FANOUT,
		skipNpm = STATIC_PAGES_SKIP_NPM,
	}: StaticPagesOptions = {},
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
				entries
					.filter(
						(e) =>
							!initial.has(e) && !(skipNpm && isNpmChunk(byName.get(e) as GraphChunk)),
					)
					.forEach((e) => found.add(e));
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
