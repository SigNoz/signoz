import type { ChunkGraph, GraphChunk, PlanGroup } from './types';

/** Module id to its planned chunk: a group name, or the pass-1 file it stays in. */
function plannedChunkOf(
	pass1: ChunkGraph,
	groups: PlanGroup[],
): Map<string, string> {
	const groupOfFile = new Map(
		groups.flatMap((g) => g.files.map((f) => [f, g.name] as const)),
	);
	const planned = new Map<string, string>();
	for (const chunk of pass1.chunks) {
		const key = groupOfFile.get(chunk.fileName) ?? chunk.fileName;
		for (const id of Object.keys(chunk.modules)) {
			planned.set(id, key);
		}
	}
	return planned;
}

function plannedKeys(
	chunk: GraphChunk,
	planned: Map<string, string>,
	seen: Set<string>,
): Set<string> {
	const keys = new Set<string>();
	for (const id of Object.keys(chunk.modules)) {
		const key = planned.get(id);
		if (key !== undefined) {
			keys.add(key);
			seen.add(id);
		}
	}
	return keys;
}

/**
 * Differences between the chunks pass 2 emitted and the plan: pass 1's chunks with
 * each group's files folded into one. Modules pass 1 did not have are ignored.
 */
export function checkMembership(
	pass1: ChunkGraph,
	groups: PlanGroup[],
	pass2: ChunkGraph,
): string[] {
	const planned = plannedChunkOf(pass1, groups);
	const problems: string[] = [];
	const chunkOfKey = new Map<string, string>();
	const seen = new Set<string>();
	for (const chunk of pass2.chunks) {
		const keys = plannedKeys(chunk, planned, seen);
		if (keys.size > 1) {
			problems.push(`${chunk.fileName} mixes ${[...keys].join(', ')}`);
		}
		for (const key of keys) {
			const other = chunkOfKey.get(key);
			if (other !== undefined) {
				problems.push(`${key} is split across ${other} and ${chunk.fileName}`);
			}
			chunkOfKey.set(key, chunk.fileName);
		}
	}
	const lost = planned.size - seen.size;
	if (lost) {
		problems.push(`${lost} modules of pass 1 are missing from pass 2`);
	}
	return problems;
}
