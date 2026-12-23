import type { Rolldown } from 'vite';

import { IMPORT_MAP_FILE } from './constants';
import type { ChunkGraph, GraphAsset, GraphChunk } from './types';

type OutputItem = Rolldown.OutputChunk | Rolldown.OutputAsset;

function readImportMap(items: OutputItem[]): Record<string, string> | null {
	const asset = items.find((item) => item.fileName === IMPORT_MAP_FILE);
	if (!asset || asset.type !== 'asset') {
		return null;
	}
	try {
		return JSON.parse(Buffer.from(asset.source).toString()).imports ?? null;
	} catch (cause) {
		throw new Error(`chunk plan: ${IMPORT_MAP_FILE} is not valid JSON`, {
			cause,
		});
	}
}

function toGraphChunk(chunk: Rolldown.OutputChunk): GraphChunk {
	const modules: Record<string, number> = {};
	for (const [id, rendered] of Object.entries(chunk.modules)) {
		modules[id] = rendered.renderedLength;
	}
	return {
		fileName: chunk.fileName,
		name: chunk.name,
		isEntry: chunk.isEntry,
		isDynamicEntry: chunk.isDynamicEntry,
		imports: [...chunk.imports],
		dynamicImports: [...chunk.dynamicImports],
		css: [...(chunk.viteMetadata?.importedCss ?? [])],
		modules,
		codeLength: Buffer.byteLength(chunk.code),
	};
}

export function normalizeOutput(items: OutputItem[], root: string): ChunkGraph {
	const chunks: GraphChunk[] = [];
	const assets: GraphAsset[] = [];
	for (const item of items) {
		if (item.type === 'chunk') {
			chunks.push(toGraphChunk(item));
		} else {
			assets.push({
				fileName: item.fileName,
				size: Buffer.byteLength(item.source),
			});
		}
	}
	return { root, importMap: readImportMap(items), chunks, assets };
}
