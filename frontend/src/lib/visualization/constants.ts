/** Bucket count used when a histogram panel doesn't specify one. */
export const DEFAULT_BUCKET_COUNT = 30;

/** How a null run is rendered: dropped, kept as-is, or expanded to a visible gap. */
export const NULL_REMOVE = 0;
export const NULL_RETAIN = 1;
export const NULL_EXPAND = 2;

/**
 * "Nice" histogram bucket widths.
 * Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.
 */
export const HISTOGRAM_BUCKET_SIZES = [
	1e-9, 2e-9, 25e-10, 4e-9, 5e-9, 1e-8, 2e-8, 25e-9, 4e-8, 5e-8, 1e-7, 2e-7,
	25e-8, 4e-7, 5e-7, 1e-6, 2e-6, 25e-7, 4e-6, 5e-6, 1e-5, 2e-5, 25e-6, 4e-5,
	5e-5, 1e-4, 2e-4, 25e-5, 4e-4, 5e-4, 1e-3, 2e-3, 25e-4, 4e-3, 5e-3, 0.01, 0.02,
	0.025, 0.04, 0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 1, 2, 4, 5, 10, 20, 25, 40, 50,
	100, 200, 250, 400, 500, 1e3, 2e3, 2500, 4e3, 5e3, 1e4, 2e4, 25e3, 4e4, 5e4,
	1e5, 2e5, 25e4, 4e5, 5e5, 1e6, 2e6, 25e5, 4e6, 5e6, 1e7, 2e7, 25e6, 4e7, 5e7,
	1e8, 2e8, 25e7, 4e8, 5e8, 1e9, 2e9, 25e8, 4e9, 5e9,
];
