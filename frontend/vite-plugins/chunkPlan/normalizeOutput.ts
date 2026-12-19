import type { Rolldown } from 'vite';

import { IMPORT_MAP_FILE } from './constants';
import type { ChunkGraph, GraphAsset, GraphChunk } from './types';

type OutputItem = Rolldown.OutputChunk | Rolldown.OutputAsset;

function readImportMap(items: OutputItem[]): Record<string, string> | null {
	const asset = items.find(
		(item) => item.type === 'asset' && item.fileName.endsWith(IMPORT_MAP_FILE),
	);
	if (!asset || asset.type !== 'asset') {
		return null;
	}
	return JSON.parse(String(asset.source)).imports ?? null;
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
		codeLength: chunk.code.length,
	};
}

export function normalizeOutput(items: OutputItem[], root: string): ChunkGraph {
	const chunks: GraphChunk[] = [];
	const assets: GraphAsset[] = [];
	for (const item of items) {
		if (item.type === 'chunk') {
			chunks.push(toGraphChunk(item));
		} else {
			assets.push({ fileName: item.fileName, size: item.source.length });
		}
	}
	return { root, importMap: readImportMap(items), chunks, assets };
}
