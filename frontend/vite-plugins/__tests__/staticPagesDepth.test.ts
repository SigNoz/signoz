import { STATIC_PAGES_DEPTH } from '../chunkPlan/constants';
import { staticPagesDepth } from '../chunkPlan/staticPagesDepth';

describe('staticPagesDepth', () => {
	it.each([
		[undefined, null],
		['', null],
		['recorded', null],
		['static', STATIC_PAGES_DEPTH],
		['static:0', 0],
		['static:3', 3],
		['static:deep', STATIC_PAGES_DEPTH],
		['static:-1', STATIC_PAGES_DEPTH],
	])('reads %p as %p', (value, depth) => {
		expect(staticPagesDepth(value)).toBe(depth);
	});
});
