import { hasBit } from './bitset';
import { resolveImports } from './buildModel';
import { computeReach } from './reachability';
import type { ChunkGraph } from './types';

/** Static-import cycles that pass through a chunk holding a planned group. */
export function plannedCycles(
	graph: ChunkGraph,
	plannedModules: Set<string>,
): string[][] {
	const chunks = resolveImports(graph);
	const index = new Map(chunks.map((c, i) => [c.fileName, i]));
	const deps = chunks.map(
		(c) =>
			new Set(
				c.imports.filter((f) => index.has(f)).map((f) => index.get(f) as number),
			),
	);
	const reach = computeReach(
		chunks.map((_, i) => i),
		deps,
	);
	const cycles: string[][] = [];
	chunks.forEach((chunk, i) => {
		if (!Object.keys(chunk.modules).some((id) => plannedModules.has(id))) {
			return;
		}
		const members = chunks.filter(
			(_, j) => j !== i && hasBit(reach[i], j) && hasBit(reach[j], i),
		);
		if (members.length) {
			cycles.push([chunk.fileName, ...members.map((c) => c.fileName)]);
		}
	});
	return cycles;
}
