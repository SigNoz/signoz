import { buildModel } from '../buildModel';
import { MergeState } from '../mergeState';
import { pageRequests } from '../pageRequests';
import type { ChunkGraph, GraphChunk } from '../types';
import { chunk, entry, graph, route } from './chunkPlanGraph';

const styled = (base: GraphChunk, ...css: string[]): GraphChunk => ({
	...base,
	css,
});

const withAssets = (chunks: GraphChunk[]): ChunkGraph => ({
	...graph(chunks),
	assets: [{ fileName: 's.css', size: 500 }],
});

const PAGES = { p: ['src/r.ts'] };

describe('a stylesheet listed by several lazy chunks', () => {
	it('counts once, on the innermost chunk, when one imports the other', () => {
		const model = buildModel(
			withAssets([
				entry(['r']),
				styled(route('r', ['mid']), 's.css'),
				chunk('mid', { imports: ['shared'] }),
				styled(chunk('shared'), 's.css'),
			]),
			PAGES,
		);

		expect(model.sheets).toStrictEqual([[], [], ['s.css']]);
		expect(model.size).toStrictEqual([1000, 1000, 1500]);
		// index, r, mid, shared and s.css.
		expect(new MergeState(model).requests[0]).toBe(5);
		expect(pageRequests(model)).toStrictEqual({ p: 5 });
	});

	it('keeps one owner when the chunks import each other', () => {
		const model = buildModel(
			withAssets([
				entry(['r']),
				styled(route('r', ['a']), 's.css'),
				styled(chunk('a', { imports: ['r'] }), 's.css'),
			]),
			PAGES,
		);

		expect(model.sheets.flat()).toStrictEqual(['s.css']);
	});

	it('counts once in the final check when neither imports the other', () => {
		const model = buildModel(
			withAssets([
				entry(['r']),
				route('r', ['a', 'b']),
				styled(chunk('a'), 's.css'),
				styled(chunk('b'), 's.css'),
			]),
			PAGES,
		);

		expect(pageRequests(model)).toStrictEqual({ p: 5 });
	});
});
