import { NPM_KEY_PREFIX, TIER_RATES, VOLATILE_PACKAGES } from './constants';

/** Module key to the probability that one release changes it. */
export type ChurnRate = (key: string) => number;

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
