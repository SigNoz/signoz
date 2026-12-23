import { TIER_RATES } from '../constants';
import { moduleKey } from '../moduleKey';
import { tierRate } from '../tierRates';

describe('tierRate', () => {
	it.each([
		['npm:react/index.js', TIER_RATES.npm],
		['npm:lodash-es/_baseGet.js', TIER_RATES.npm],
		['npm:@signozhq/ui/dist/button.js', TIER_RATES.signozhq],
		['npm:@signozhq/icons/dist/index.js', TIER_RATES.signozhq],
		['npm:@other/ui/dist/button.js', TIER_RATES.npm],
		['npm:dompurify/dist/purify.es.mjs', TIER_RATES.volatile],
		['npm:axios/lib/axios.js', TIER_RATES.volatile],
		['npm:uuid/dist/esm/v4.js', TIER_RATES.volatile],
		['npm:react-router/dist/index.js', TIER_RATES.volatile],
		['npm:react-resizable-panels/dist/index.js', TIER_RATES.volatile],
		['npm:react-router-dom/dist/index.js', TIER_RATES.npm],
		['src/container/Header.tsx', TIER_RATES.src],
		['src/api/generated/services/logs.ts', TIER_RATES.generated],
		['src/api/index.ts', TIER_RATES.src],
		['vite/preload-helper.js', TIER_RATES.src],
	])('rates %s at %p', (key, rate) => {
		expect(tierRate(key)).toBe(rate);
	});

	it('rates a module by its package, whatever the install layout', () => {
		const key = moduleKey(
			'node_modules/.pnpm/@signozhq+ui@0.4.0/node_modules/@signozhq/ui/dist/a.js',
		);

		expect(key).toBe('npm:@signozhq/ui/dist/a.js');
		expect(tierRate(key)).toBe(TIER_RATES.signozhq);
	});
});
