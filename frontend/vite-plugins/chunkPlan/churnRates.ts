import { existsSync, readFileSync } from 'node:fs';

/** churn.json: changes per file and per dependency over the last `releases` minor releases. */
export interface ChurnData {
	releases: number;
	from: string;
	/** Directory to file name to releases that changed it. */
	dirs: Record<string, Record<string, number>>;
	packages: Record<string, number>;
}

/** Module key to the probability that one release changes it. */
export type ChurnRate = (key: string) => number;

const NPM = 'npm:';

/** A file no release changed still changes about once in 80 releases. */
const FILE_BASE_RATE = 0.012;

/** Each change in the window adds this much, scaled to 20 releases. */
const FILE_RATE_PER_CHANGE = 0.3;

const PACKAGE_BASE_RATE = 0.01;

export function readChurnFile(file: string): ChurnData | null {
	return existsSync(file)
		? (JSON.parse(readFileSync(file, 'utf8')) as ChurnData)
		: null;
}

function packageName(path: string): string {
	const parts = path.split('/');
	return path.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

export function churnRates(data: ChurnData | null): ChurnRate {
	const releases = Math.max(data?.releases ?? 1, 1);
	return (key) => {
		if (key.startsWith(NPM)) {
			const changes = data?.packages[packageName(key.slice(NPM.length))] ?? 0;
			return Math.min(PACKAGE_BASE_RATE + changes / releases, 0.9);
		}
		const cut = key.lastIndexOf('/');
		const changes = data?.dirs[key.slice(0, cut)]?.[key.slice(cut + 1)] ?? 0;
		return Math.min(
			FILE_BASE_RATE + (FILE_RATE_PER_CHANGE * changes) / releases,
			0.5,
		);
	};
}

/** Stable key of a module across releases: its path, or its path inside the package without the version. */
export function moduleKey(relativeId: string): string {
	const marker = 'node_modules/';
	const i = relativeId.lastIndexOf(marker);
	return i >= 0
		? `${NPM}${relativeId.slice(i + marker.length)}`
		: relativeId.replace(/\?.*$/, '');
}
