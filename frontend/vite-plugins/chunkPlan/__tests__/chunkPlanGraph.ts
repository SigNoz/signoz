import type { ChunkGraph, GraphChunk } from '../types';

export const ROOT = '/repo';

interface ChunkSpec {
	imports?: string[];
	dynamicImports?: string[];
	entry?: boolean;
	dynamicEntry?: boolean;
	size?: number;
	modules?: string[];
}

export function chunk(name: string, spec: ChunkSpec = {}): GraphChunk {
	const size = spec.size ?? 1000;
	return {
		fileName: `${name}.js`,
		name,
		isEntry: !!spec.entry,
		isDynamicEntry: !!spec.dynamicEntry,
		imports: (spec.imports ?? []).map((f) => `${f}.js`),
		dynamicImports: (spec.dynamicImports ?? []).map((f) => `${f}.js`),
		css: [],
		modules: Object.fromEntries(
			(spec.modules ?? [`${ROOT}/src/${name}.ts`]).map((id) => [id, size]),
		),
		codeLength: size,
	};
}

export function graph(chunks: GraphChunk[]): ChunkGraph {
	return { root: ROOT, importMap: null, chunks, assets: [] };
}

/** An entry that lazily loads one route per name. */
export function entry(routes: string[]): GraphChunk {
	return chunk('index', { entry: true, dynamicImports: routes });
}

export function route(name: string, imports: string[]): GraphChunk {
	return chunk(name, { dynamicEntry: true, imports });
}

/**
 * The graph as a build with `chunkImportMap` emits it: content hashes in the file names, and
 * imports that go through import map keys.
 */
export function hashed(source: ChunkGraph, hash: string): ChunkGraph {
	const file = (name: string): string =>
		`assets/${name.replace(/\.js$/, '')}-${hash}.js`;
	const key = (name: string): string =>
		`assets/${name.replace(/\.js$/, '')}-key.js`;
	return {
		...source,
		importMap: Object.fromEntries(
			source.chunks.map((c) => [`./${key(c.fileName)}`, `./${file(c.fileName)}`]),
		),
		chunks: source.chunks.map((c) => ({
			...c,
			fileName: file(c.fileName),
			imports: c.imports.map(key),
			dynamicImports: c.dynamicImports.map(key),
		})),
	};
}
