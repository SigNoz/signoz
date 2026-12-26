// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

const SECONDS_PER_UNIT: Record<string, number> = {
	y: 31536000,
	M: 2592000,
	w: 604800,
	d: 86400,
	h: 3600,
	m: 60,
	s: 1,
	ms: 0.001,
};

const INTERVAL_REGEX = /(-?\d+(?:\.\d+)?)(ms|[Mwdhmsy])/;

const ROUNDED_RANGES = ['now/d', 'now/w', 'now/M', 'now/y', 'now/fQ', 'now/fy'];

export function isValidTimeSpan(value: string): boolean {
	if (value.startsWith('$') || value.startsWith('+$')) {
		return true;
	}
	let expr = value;
	if (!expr.includes('now')) {
		expr = (expr.startsWith('+') ? 'now' : 'now-') + expr;
	}
	return ROUNDED_RANGES.includes(expr) || /^now[-+]\d+\w/.test(expr);
}

export function intervalToSeconds(value: string): number {
	if (Number(value)) {
		return parseInt(value, 10);
	}
	const matches = value.match(INTERVAL_REGEX);
	if (!matches) {
		throw new Error(
			`Invalid interval string, has to be either unit-less or end with one of the following units: "${Object.keys(
				SECONDS_PER_UNIT,
			).join(', ')}"`,
		);
	}
	return SECONDS_PER_UNIT[matches[2]] * parseInt(matches[1], 10);
}

export function secondsToHms(seconds: number): string {
	const units: [number, string][] = [
		[Math.floor(seconds / 31536000), 'y'],
		[Math.floor((seconds % 31536000) / 86400), 'd'],
		[Math.floor(((seconds % 31536000) % 86400) / 3600), 'h'],
		[Math.floor((((seconds % 31536000) % 86400) % 3600) / 60), 'm'],
		[Math.floor((((seconds % 31536000) % 86400) % 3600) % 60), 's'],
		[Math.floor(seconds * 1000), 'ms'],
	];
	const largest = units.find(([count]) => count);
	return largest ? `${largest[0]}${largest[1]}` : 'less than a millisecond';
}
