#!/usr/bin/env node
/**
 * Prints the story files a change can affect, one per line, relative to
 * `frontend/`. Reads changed paths (relative to the repo root) on stdin and the
 * module graph `storybook build --stats-json` writes.
 *
 *   git diff --name-only main...HEAD | node scripts/select-stories.mjs <preview-stats.json>
 *   node scripts/select-stories.mjs --all <preview-stats.json>
 *
 * A story is selected when it imports a changed file, directly or through other
 * modules. Every story is selected when a changed file reaches `.storybook/` (it
 * renders around every story), can configure the build, or is a kind of source
 * the graph never lists. Any other file missing from the graph reaches no story.
 */
import { readFileSync } from 'node:fs';

const FULL_RUN_PATHS = [
	/^\.github\/workflows\/jsci\.yaml$/,
	/^frontend\/\.storybook\//,
	/^frontend\/public\//,
	// Every config file sits directly in `frontend/`.
	/^frontend\/(?!.*\.md$)[^/]+$/,
	/^frontend\/(vite-plugins|plugins\/rules\/shared)\//,
	/^frontend\/scripts\/(test-storybook\.sh|select-stories\.mjs)$/,
];
// Sass partials are compiled inside the `.scss` that uses them and workers are
// bundled on their own, so the graph never lists them.
const UNLISTED_SOURCE = /^\.\/src\/.*\.(scss|sass|css|worker\.ts)$/;
// Lazily imports every page. The app layout reaches it for the route paths, and
// no story renders a page through it.
const LAZY_PAGES = './src/AppRoutes/pageComponents.ts';
const STORY_FILE = /\.stories\.tsx?$/;

const args = process.argv.slice(2);
const shouldSelectAll = args.includes('--all');
const statsPath = args.find((arg) => arg !== '--all');
if (!statsPath) {
	console.error('Usage: select-stories.mjs [--all] <preview-stats.json>');
	process.exit(2);
}

const { modules } = JSON.parse(readFileSync(statsPath, 'utf8'));
const importersById = new Map(
	modules.map((module) => [
		module.id,
		module.reasons.map((reason) => reason.moduleName),
	]),
);
const allStories = [...importersById.keys()].filter((id) =>
	STORY_FILE.test(id),
);

function selectAll(reason) {
	console.error(`Selecting every story: ${reason}`);
	return allStories;
}

/**
 * Walks importers up from `id`. Returns the stories reached, or the module
 * under `.storybook/` that imports it, which means every story is affected.
 */
function findImportingStories(id) {
	const stories = [];
	const pending = [id];
	const seen = new Set(pending);
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === LAZY_PAGES) {
			continue;
		}
		if (current.startsWith('./.storybook/')) {
			return { storybookModule: current, stories };
		}
		if (STORY_FILE.test(current)) {
			stories.push(current);
		}
		const importers = (importersById.get(current) ?? []).filter(
			(importer) => !seen.has(importer) && !importer.startsWith('/virtual:'),
		);
		importers.forEach((importer) => seen.add(importer));
		pending.push(...importers);
	}
	return { stories };
}

function select(changedFiles) {
	const fullRunFile = changedFiles.find((file) =>
		FULL_RUN_PATHS.some((pattern) => pattern.test(file)),
	);
	if (fullRunFile) {
		return selectAll(`${fullRunFile} changed`);
	}

	const selected = new Set();
	// The graph lists what stories import from the rest of the repo as `./../`.
	const ids = changedFiles.map((file) =>
		file.startsWith('frontend/')
			? `./${file.slice('frontend/'.length)}`
			: `./../${file}`,
	);
	for (const id of ids) {
		if (!importersById.has(id)) {
			if (UNLISTED_SOURCE.test(id)) {
				return selectAll(`${id} is not in the module graph`);
			}
			continue;
		}
		const { storybookModule, stories } = findImportingStories(id);
		if (storybookModule) {
			return selectAll(`${id} is imported by ${storybookModule}`);
		}
		stories.forEach((story) => selected.add(story));
	}
	return [...selected];
}

const changedFiles = shouldSelectAll
	? []
	: readFileSync(0, 'utf8')
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);
const stories = shouldSelectAll ? selectAll('--all') : select(changedFiles);

const lines = [...stories]
	.sort((a, b) => a.localeCompare(b))
	.map((story) => `${story.slice('./'.length)}\n`);
process.stdout.write(lines.join(''));
