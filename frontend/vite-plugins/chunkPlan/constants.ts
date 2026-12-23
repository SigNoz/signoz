/** Requests a page may make, as counted in the browser. */
export const MAX_OBSERVED_REQUESTS = 92;

/** Files the app adds at runtime on every page: the uPlot `?url` stylesheet link. */
export const RUNTIME_REQUESTS = 1;

/** A merged group can emit one more CSS file than the planner counts. */
export const CSS_DRIFT = 1;

/** Requests the planner aims for per page, first load included. */
export const PLAN_TARGET = MAX_OBSERVED_REQUESTS - RUNTIME_REQUESTS - CSS_DRIFT;

/** Requests the static graph may show per page once the plan is built. */
export const MAX_GRAPH_REQUESTS = MAX_OBSERVED_REQUESTS - RUNTIME_REQUESTS;

export const PLAN_GROUP_PREFIX = 'pm-';

/** Candidate merges evaluated exactly per iteration, and over-target pages searched. */
export const PLAN_TOP_K = 200;
export const PLAN_PIVOTS = 3;

/** Weight of expected re-downloaded bytes per release against bytes added to a cold load. */
export const CHURN_WEIGHT = 30;

/** Chance a lazy chunk is renamed in a release without a module change (export or import lists). */
export const CHUNK_RENAME_RATE = 0.5;

export const CHUNK_PLAN_ENV = 'SIGNOZ_CHUNK_PLAN';

/** Levels of nested dynamic imports a static page follows from its route. */
export const STATIC_PAGES_DEPTH = 1;

/** A nested dynamic import of a chunk with npm package code only (a highlighter, a locale) starts no page. */
export const STATIC_PAGES_SKIP_NPM = true;

/** A chunk with more dynamic imports than this is a lookup (icons, glob maps): one is loaded, not all. */
export const STATIC_PAGES_MAX_FANOUT = 8;

/** Static pages carry the target; dynamic entries only weigh in against waste. */
export const PAGES_AUDIENCE = {
	pageWeight: 1,
	routeWeight: 0.1,
	nestedWeight: 0.1,
	dynamicTargeted: false,
};

/** Without page data every dynamic entry is a page with the target. */
export const DYNAMIC_AUDIENCE = {
	pageWeight: 1,
	routeWeight: 1,
	nestedWeight: 1,
	dynamicTargeted: true,
};

/** The import map Vite writes when `build.chunkImportMap` is on. */
export const IMPORT_MAP_FILE = 'importmap.json';

/** Prefix of the module keys that name an npm package file. */
export const NPM_KEY_PREFIX = 'npm:';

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
export const VOLATILE_PACKAGES = new Set([
	'dompurify',
	'axios',
	'uuid',
	'react-router',
	'react-resizable-panels',
]);
