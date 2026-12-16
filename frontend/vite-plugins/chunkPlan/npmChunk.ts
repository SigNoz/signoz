import type { GraphChunk } from './types';

const NODE_MODULES = 'node_modules/';
const VIRTUAL_PREFIX = '\0';

/** A chunk of npm package code only: every module is under `node_modules/` or a virtual helper. */
export function isNpmChunk(chunk: GraphChunk): boolean {
	const ids = Object.keys(chunk.modules);
	const isNpm = (id: string): boolean => id.includes(NODE_MODULES);
	return (
		ids.some(isNpm) &&
		ids.every((id) => isNpm(id) || id.startsWith(VIRTUAL_PREFIX))
	);
}
