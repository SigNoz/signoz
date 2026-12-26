#!/usr/bin/env node
// Usage: node scripts/affected-tests.mjs [--suite unit|storybook|e2e|all] [--base <ref>] [--list] [-- <runner args>]
import path from 'node:path';

import {
	E2E,
	e2eIndex,
	specsImporting,
	specsVisiting,
} from './affected/e2e.mjs';
import {
	REPO,
	changedFiles,
	changedPackages,
	git,
	importersOf,
} from './affected/git.mjs';
import { FRONTEND, pnpm, relatedFiles } from './affected/jestGraph.mjs';
import { log } from './affected/log.mjs';
import { SHELL_ENTRY, pageEntries } from './affected/routes.mjs';

const SHARED = String.raw`^frontend/(pnpm-lock\.yaml|pnpm-workspace\.yaml|tsconfig.*\.json)$`;

// Any change here can affect every test of the suite, so the import graph cannot narrow it.
const RUN_ALL = {
	unit: [
		SHARED,
		String.raw`^frontend/(jest\.\w+\.\w+|babel\.config\.cjs)$`,
		'^frontend/(__mocks__|src/__tests__)/',
	],
	storybook: [
		SHARED,
		String.raw`^frontend/vite\.config\.ts$`,
		'^frontend/(\\.storybook|src/storybook/mocks|vite-plugins)/',
	],
	e2e: [
		SHARED,
		String.raw`^frontend/(vite\.config\.ts|index\.html)$`,
		'^frontend/vite-plugins/',
		String.raw`^tests/e2e/(package\.json|pnpm-lock\.yaml|playwright\.config\.ts|tsconfig\.json)$`,
		'^tests/e2e/bootstrap/',
	],
};

const STORY_MATCH = [
	'<rootDir>/src/**/*.stories.ts',
	'<rootDir>/src/**/*.stories.tsx',
];
const SHELL_SPEC_DIRS = ['app-shell', 'routing'];

function parseArgs(argv) {
	const sep = argv.indexOf('--');
	const own = sep === -1 ? argv : argv.slice(0, sep);
	const opts = {
		base: 'origin/main',
		list: false,
		suite: 'unit',
		extra: sep === -1 ? [] : argv.slice(sep + 1),
	};
	for (let i = 0; i < own.length; i++) {
		if (own[i] === '--base') {
			opts.base = own[++i];
		} else if (own[i] === '--suite') {
			opts.suite = own[++i];
		} else if (own[i] === '--list') {
			opts.list = true;
		}
	}
	return opts;
}

// src/pages/DashboardPage/x/y.test.tsx -> pages/DashboardPage
function srcFeature(file) {
	const parts = path.relative(path.join(FRONTEND, 'src'), file).split(path.sep);
	return parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts[0];
}

function printGroups(title, files, feature) {
	const groups = Object.entries(Object.groupBy(files, feature)).sort(
		(a, b) => b[1].length - a[1].length,
	);
	log(`\n[${title}] ${groups.length} features, ${files.length} files:`);
	groups.forEach(([name, list]) =>
		log(`  ${String(list.length).padStart(4)}  ${name}`),
	);
}

// Swaps a dependency-only package.json bump for the source files that import the bumped packages.
function expandBumps(files, mergeBase) {
	if (!files.includes('frontend/package.json')) {
		return { files };
	}
	const pkgs = changedPackages(mergeBase, 'frontend/package.json');
	if (!pkgs) {
		return {
			files,
			reason: 'frontend/package.json changed beyond dependency versions',
		};
	}
	log(`\nBumped packages: ${pkgs.join(', ')}`);
	const rest = files.filter(
		(f) => f !== 'frontend/package.json' && f !== 'frontend/pnpm-lock.yaml',
	);
	return {
		files: [
			...new Set([
				...rest,
				...pkgs.flatMap((p) => importersOf(p, 'frontend/src')),
			]),
		],
	};
}

const planners = {
	unit: (src) => ({ files: relatedFiles(src), feature: srcFeature }),
	storybook: (src) => ({
		files: relatedFiles(src, STORY_MATCH),
		feature: srcFeature,
	}),
	e2e: (src, changed) => {
		const pages = pageEntries();
		const hit = new Set(
			relatedFiles(src, [...pages.map((p) => p.file), SHELL_ENTRY]),
		);
		const routes = pages.filter((p) => hit.has(p.file)).flatMap((p) => p.paths);
		log(
			`\n[e2e] routes reached: ${routes.join(' ') || 'none'}${hit.has(SHELL_ENTRY) ? ' + app shell' : ''}`,
		);
		const index = e2eIndex(pages.flatMap((p) => p.paths));
		const shell = hit.has(SHELL_ENTRY)
			? index.specs.filter((s) => SHELL_SPEC_DIRS.includes(index.feature(s)))
			: [];
		const own = specsImporting(
			index,
			changed.filter((f) => f.startsWith('tests/e2e/')),
		);
		return {
			files: [...new Set([...specsVisiting(index, routes), ...own, ...shell])],
			feature: index.feature,
		};
	},
};

const runners = {
	unit: (files, extra) =>
		pnpm(
			['exec', 'jest', ...(files ? ['--runTestsByPath', ...files] : []), ...extra],
			FRONTEND,
		),
	storybook: (files, extra) =>
		pnpm(
			[
				'test:storybook',
				...(files ?? []).map((f) => path.relative(FRONTEND, f)),
				...extra,
			],
			FRONTEND,
		),
	e2e: (files, extra) =>
		pnpm(
			[
				'exec',
				'playwright',
				'test',
				...(files ?? []).map((f) => path.relative(E2E, f)),
				...extra,
			],
			E2E,
		),
};

function runSuite(suite, changed, bumpReason, src, opts) {
	const trigger = changed.find((f) =>
		RUN_ALL[suite].some((re) => new RegExp(re).test(f)),
	);
	const reason = bumpReason ?? (trigger && `${trigger} affects every test`);
	if (reason) {
		log(`\n[${suite}] ${reason}; running the full suite.`);
		return opts.list ? 0 : runners[suite](null, opts.extra).status;
	}
	const { files, feature } = planners[suite](src, changed);
	printGroups(suite, files, feature);
	if (opts.list || !files.length) {
		return 0;
	}
	return runners[suite](files, opts.extra).status;
}

const opts = parseArgs(process.argv.slice(2));
const mergeBase = git('merge-base', opts.base, 'HEAD');
const original = changedFiles(mergeBase);
if (!original.length) {
	log(`No frontend or e2e changes since ${opts.base}.`);
	process.exit(0);
}
log(`Changed files since ${opts.base} (${original.length}):`);
original.forEach((f) => log(`  ${f}`));

const { files: changed, reason: bumpReason } = expandBumps(original, mergeBase);
const src = changed
	.filter((f) => f.startsWith('frontend/'))
	.map((f) => path.join(REPO, f));
const suites = opts.suite === 'all' ? Object.keys(planners) : [opts.suite];
const failed = suites.filter(
	(s) => runSuite(s, changed, bumpReason, src, opts) !== 0,
);
if (failed.length) {
	log(`\nFailed: ${failed.join(', ')}`);
}
process.exit(failed.length ? 1 : 0);
