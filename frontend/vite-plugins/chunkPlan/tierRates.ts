import { NPM_KEY_PREFIX } from './moduleKey';

/** Module key to the probability that one release changes it. */
export type ChurnRate = (key: string) => number;

/**
 * Per-release change probability of a module by kind, measured over the 30 releases from
 * v0.131.1 to main: 299 of 332 bundled packages never changed, `@signozhq/ui` and
 * `design-tokens` changed in 3, `src/` files changed 0.051 times per release.
 */
export const TIER_RATES = {
	npm: 0.01,
	signozhq: 0.15,
	volatile: 0.1,
	src: 0.05,
	generated: 0.1,
};

/** The packages that changed in 3 or 4 of those 30 releases. */
const VOLATILE_PACKAGES = new Set([
	'dompurify',
	'axios',
	'uuid',
	'react-router',
	'react-resizable-panels',
]);

const SIGNOZHQ_SCOPE = '@signozhq/';
const GENERATED_DIR = 'src/api/generated/';

function packageName(path: string): string {
	const parts = path.split('/');
	return path.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

export function tierRate(key: string): number {
	if (key.startsWith(NPM_KEY_PREFIX)) {
		const name = packageName(key.slice(NPM_KEY_PREFIX.length));
		if (name.startsWith(SIGNOZHQ_SCOPE)) {
			return TIER_RATES.signozhq;
		}
		return VOLATILE_PACKAGES.has(name) ? TIER_RATES.volatile : TIER_RATES.npm;
	}
	return key.startsWith(GENERATED_DIR) ? TIER_RATES.generated : TIER_RATES.src;
}
