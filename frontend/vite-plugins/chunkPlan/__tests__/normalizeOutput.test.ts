import { normalizeOutput } from '../normalizeOutput';
import { outputAsset, outputChunk } from './bundleOutput';
import { chunk, ROOT } from './chunkPlanGraph';

const IMPORTS = { './assets/a-key.js': './assets/a-1.js' };
const IMPORT_MAP = JSON.stringify({ imports: IMPORTS });

describe('normalizeOutput', () => {
	it('keeps the fields of a chunk the planner reads', () => {
		const a = chunk('a', { imports: ['b'], dynamicImports: ['c'] });

		expect(normalizeOutput([outputChunk(a)], ROOT)).toStrictEqual({
			root: ROOT,
			importMap: null,
			chunks: [a],
			assets: [],
		});
	});

	it('measures code and assets in bytes', () => {
		const output = normalizeOutput(
			[
				outputChunk(chunk('a'), 'é'),
				outputAsset('text.css', '→'),
				outputAsset('binary.css', new Uint8Array(5)),
			],
			ROOT,
		);

		expect(output.chunks[0].codeLength).toBe(2);
		expect(output.assets.map((a) => a.size)).toStrictEqual([3, 5]);
	});

	it.each([
		['text', IMPORT_MAP],
		['bytes', new Uint8Array(Buffer.from(IMPORT_MAP))],
	])('reads an import map emitted as %s', (_label, source) => {
		const output = normalizeOutput(
			[
				outputAsset('legacy-importmap.json', 'not the import map'),
				outputAsset('importmap.json', source),
			],
			ROOT,
		);

		expect(output.importMap).toStrictEqual(IMPORTS);
	});

	it('names the file when the import map is not valid JSON', () => {
		expect(() =>
			normalizeOutput([outputAsset('importmap.json', '{')], ROOT),
		).toThrow('chunk plan: importmap.json is not valid JSON');
	});
});
