import type { Rolldown } from 'vite';

import type { GraphChunk } from '../types';

export function outputChunk(
	chunk: GraphChunk,
	code = 'x'.repeat(chunk.codeLength),
): Rolldown.OutputChunk {
	return {
		type: 'chunk',
		immutable: false,
		code,
		name: chunk.name,
		fileName: chunk.fileName,
		preliminaryFileName: chunk.fileName,
		sourcemapFileName: null,
		map: null,
		isEntry: chunk.isEntry,
		isDynamicEntry: chunk.isDynamicEntry,
		facadeModuleId: null,
		exports: [],
		imports: chunk.imports,
		dynamicImports: chunk.dynamicImports,
		moduleIds: Object.keys(chunk.modules),
		modules: Object.fromEntries(
			Object.entries(chunk.modules).map(([id, renderedLength]) => [
				id,
				{ code: null, renderedLength, renderedExports: [] },
			]),
		),
	};
}

export function outputAsset(
	fileName: string,
	source: string | Uint8Array,
): Rolldown.OutputAsset {
	return {
		type: 'asset',
		immutable: false,
		fileName,
		source,
		name: undefined,
		names: [],
		originalFileName: null,
		originalFileNames: [],
	};
}
